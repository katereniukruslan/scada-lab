#!/usr/bin/env bash
# Starts a wind farm: one simulator process per turbine of a farm list (ADR-0029), each with its own id, type,
# Modbus port and wind seed. Shows which turbines are up, reports a turbine that exits, stops the whole farm on Ctrl+C.
#
# Usage: scripts/farm.sh [--follow] [farm list=simulator/farms/demo-8.yaml]
#   --follow   also print every turbine's log lines, prefixed with its id (fine for 8 turbines, noise for 100)
#
# Logs: .farm/logs/<id>.log (gitignored), one file per turbine, replaced on every start.
# Stop one turbine: `kill <pid>` with the pid from the table (scenario S-09); the others keep running.
# Needs: dotnet, yq (mikefarah/yq, installed by .devcontainer/post-create.sh).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROJECT="$ROOT/simulator/ScadaLab.Simulator"
BIN="$PROJECT/bin/Debug/net10.0"
LOGS="$ROOT/.farm/logs"

FOLLOW=0
FILE="$ROOT/simulator/farms/demo-8.yaml"
for arg in "$@"; do
  case "$arg" in
    --follow) FOLLOW=1 ;;
    -h | --help) sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    -*) echo "unknown option: $arg" >&2; exit 2 ;;
    *) FILE="$arg" ;;
  esac
done

fail() { echo "farm: $*" >&2; exit 1; }

command -v yq >/dev/null || fail "yq is not installed: rebuild the dev container (.devcontainer/post-create.sh installs it)."
[[ -f $FILE ]] || fail "no farm list at $FILE"

# ---------- read and check the farm list ----------

# One tab-separated line per turbine: id, type, port, seed. A missing field comes out empty and fails the checks below.
mapfile -t rows < <(yq '.turbines[] | [.id // "", .type // "", .port // "", .seed // ""] | @tsv' "$FILE")
((${#rows[@]} > 0)) || fail "$FILE has no turbines (expected a list under 'turbines:')"

ids=() types=() ports=() seeds=()
declare -A seen_id=() seen_port=()
for i in "${!rows[@]}"; do
  IFS=$'\t' read -r id type port seed <<<"${rows[$i]}"
  where="$FILE, turbine $((i + 1))"
  # The same alphabet the simulator accepts for Simulator:Turbine:Id; the id also names the log file.
  [[ $id =~ ^[A-Za-z0-9-]{1,32}$ ]] || fail "$where: id '$id' must be 1-32 letters, digits or '-'"
  [[ -n $type ]] || fail "$where ($id): no type"
  [[ $port =~ ^[0-9]+$ ]] && ((port >= 1024 && port <= 65535)) || fail "$where ($id): port '$port' must be 1024-65535"
  [[ $seed =~ ^-?[0-9]+$ ]] || fail "$where ($id): seed '$seed' must be a whole number"
  [[ -z ${seen_id[$id]:-} ]] || fail "$where: id $id is used twice"
  [[ -z ${seen_port[$port]:-} ]] || fail "$where ($id): port $port is already used by ${seen_port[$port]}"
  seen_id[$id]=1 seen_port[$port]=$id
  ids+=("$id") types+=("$type") ports+=("$port") seeds+=("$seed")
done

# A busy port would fail one turbine after the others started: check them all first (an earlier simulator or farm).
port_open() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }
for i in "${!ids[@]}"; do
  ! port_open "${ports[$i]}" || fail "port ${ports[$i]} (${ids[$i]}) is already in use: stop the process that holds it"
done

# ---------- build once, start every turbine ----------

mkdir -p "$LOGS"
echo "building the simulator"
dotnet build "$PROJECT" -v quiet -nologo >"$ROOT/.farm/build.log" 2>&1 || { cat "$ROOT/.farm/build.log"; fail "build failed"; }

pids=() tails=()
stopping=0
cleanup() {
  stopping=1
  ((${#pids[@]})) && kill "${pids[@]}" 2>/dev/null || true
  ((${#tails[@]})) && kill "${tails[@]}" 2>/dev/null || true
  wait 2>/dev/null || true
}
trap cleanup EXIT
trap 'echo; echo "stopping the farm"; exit 0' INT TERM

echo "starting ${#ids[@]} turbines from ${FILE#"$ROOT"/}"
for i in "${!ids[@]}"; do
  log="$LOGS/${ids[$i]}.log"
  : >"$log"
  # The dll, not `dotnet run`: N parallel builds of one project would fight over its files.
  # DOTNET_CONTENTROOT: the host reads appsettings.json from its content root, the current directory by default.
  DOTNET_CONTENTROOT="$BIN" \
    Simulator__Turbine__Id="${ids[$i]}" Simulator__Turbine__Type="${types[$i]}" \
    Simulator__Modbus__Port="${ports[$i]}" Simulator__Wind__Seed="${seeds[$i]}" \
    dotnet "$BIN/ScadaLab.Simulator.dll" >>"$log" 2>&1 &
  pids+=($!)
  if ((FOLLOW)); then
    tail -n +1 -F "$log" 2>/dev/null | sed -u "s/^/[${ids[$i]}] /" &
    tails+=($!)
  fi
done

# ---------- wait until every port listens ----------

state=()
for i in "${!ids[@]}"; do state[$i]=starting; done
deadline=$((SECONDS + 20))
while ((SECONDS < deadline)); do
  pending=0
  for i in "${!ids[@]}"; do
    [[ ${state[$i]} == starting ]] || continue
    if ! kill -0 "${pids[$i]}" 2>/dev/null; then
      state[$i]=failed
    elif port_open "${ports[$i]}"; then
      state[$i]=up
    else
      pending=1
    fi
  done
  ((pending)) || break
  sleep 0.5
done

printf '\n%-8s %-7s %-6s %-8s %-8s %s\n' ID TYPE PORT PID STATE LOG
for i in "${!ids[@]}"; do
  [[ ${state[$i]} == starting ]] && state[$i]=timeout
  printf '%-8s %-7s %-6s %-8s %-8s %s\n' "${ids[$i]}" "${types[$i]}" "${ports[$i]}" "${pids[$i]}" "${state[$i]}" ".farm/logs/${ids[$i]}.log"
done
for i in "${!ids[@]}"; do
  if [[ ${state[$i]} != up ]]; then
    echo; echo "${ids[$i]} did not come up, last lines of its log:"
    tail -n 5 "$LOGS/${ids[$i]}.log"
  fi
done
echo; echo "Ctrl+C stops the farm; kill <pid> stops one turbine."

# ---------- watch: report a turbine that exits ----------

while true; do
  for i in "${!ids[@]}"; do
    [[ ${state[$i]} == up ]] || continue
    if ! kill -0 "${pids[$i]}" 2>/dev/null; then
      code=0
      wait "${pids[$i]}" 2>/dev/null || code=$?
      state[$i]=exited
      ((stopping)) || echo "$(date +%T) ${ids[$i]} exited (code $code), port ${ports[$i]} is closed"
    fi
  done
  sleep 1
done
