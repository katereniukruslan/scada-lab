#!/usr/bin/env bash
# How much memory and CPU do N simulator processes take (ADR-0029, one turbine per process)?
# Runs in the dev container. Publishes the simulator once (Release), starts N copies on ports
# BASE_PORT + i with their own wind seed, lets them warm up, then measures:
#   RSS  - resident memory of each process, summed (shared pages counted once per process)
#   PSS  - proportional memory, summed: shared pages split between processes, the real total
#   CPU  - CPU time used during the measuring window, in cores (1.0 = one core fully busy)
#
# Usage: experiments/sim-footprint/measure.sh [N=10] [seconds=30]
#   BASE_PORT=5100 by default, away from a simulator you may already run on 5020.
#   Extra .NET settings pass through, e.g. DOTNET_gcServer=1 to compare garbage collectors.
set -euo pipefail

N=${1:-10}
SECS=${2:-30}
WARMUP=10
BASE_PORT=${BASE_PORT:-5100}
ROOT=$(git rev-parse --show-toplevel)
OUT=$(mktemp -d)

echo "publishing the simulator (Release) to $OUT/app"
dotnet publish "$ROOT/simulator/ScadaLab.Simulator" -c Release -o "$OUT/app" -v quiet >"$OUT/publish.log" 2>&1 \
  || { cat "$OUT/publish.log"; exit 1; }

pids=()
cleanup() { kill "${pids[@]}" 2>/dev/null || true; }
trap cleanup EXIT

echo "starting $N simulators on ports $BASE_PORT..$((BASE_PORT + N - 1))"
for ((i = 0; i < N; i++)); do
  # The host reads appsettings.json from its content root, the current directory by default: point it at the app.
  DOTNET_CONTENTROOT="$OUT/app" Simulator__Modbus__Port=$((BASE_PORT + i)) Simulator__Wind__Seed=$i \
    dotnet "$OUT/app/ScadaLab.Simulator.dll" >"$OUT/sim$i.log" 2>&1 &
  pids+=($!)
done

sleep "$WARMUP"
for pid in "${pids[@]}"; do
  kill -0 "$pid" 2>/dev/null || { echo "simulator $pid died, log:"; cat "$OUT"/sim*.log | tail -n 20; exit 1; }
done

# utime + stime of every process, in clock ticks (/proc/<pid>/stat fields 14 and 15)
cpu_ticks() {
  local total=0 pid
  for pid in "${pids[@]}"; do
    total=$((total + $(awk '{print $14 + $15}' "/proc/$pid/stat")))
  done
  echo "$total"
}

echo "measuring for $SECS s after a ${WARMUP} s warm-up"
t1=$(cpu_ticks)
sleep "$SECS"
t2=$(cpu_ticks)
hz=$(getconf CLK_TCK)

rss_kb=$(ps -o rss= -p "$(IFS=,; echo "${pids[*]}")" | awk '{s += $1} END {print s}')
# PSS splits each shared page (runtime libraries) between the processes that map it,
# so the sum of PSS is what N processes really cost; the sum of RSS counts shared pages N times.
pss_kb=0
for pid in "${pids[@]}"; do
  pss_kb=$((pss_kb + $(awk '/^Pss:/ {print $2}' "/proc/$pid/smaps_rollup")))
done
awk -v n="$N" -v rss="$rss_kb" -v pss="$pss_kb" -v ticks=$((t2 - t1)) -v hz="$hz" -v secs="$SECS" 'BEGIN {
  printf "processes:        %d\n", n
  printf "RSS total:        %.0f MB\n", rss / 1024
  printf "RSS per process:  %.1f MB\n", rss / 1024 / n
  printf "PSS total:        %.0f MB\n", pss / 1024
  printf "PSS per process:  %.1f MB\n", pss / 1024 / n
  printf "CPU total:        %.3f cores\n", ticks / hz / secs
  printf "CPU per process:  %.4f cores\n", ticks / hz / secs / n
}'
echo "memory and cores of this machine: $(awk '/MemTotal/ {printf "%.1f GB", $2 / 1048576}' /proc/meminfo), $(nproc) cores"
