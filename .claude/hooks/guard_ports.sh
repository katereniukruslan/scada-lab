#!/usr/bin/env bash
#
# PreToolUse hook (Bash): refuse to start the simulator or the SCADA while their port is already taken.
#
# A forgotten simulator (a paused `dotnet run`, an earlier session) holds port 5020; a second one then fails
# with "address in use", and the next step tends to be stopping the wrong process. The scenario runner checks
# this itself (scripts/scenarios.sh); this hook gives a hand-started process the same check, and names the
# PID so the owner can decide what to stop. A rule that keeps being broken belongs in a check, not in a document.
#
# Exit 2 blocks the command and feeds stderr back to Claude. It covers Claude's commands only, not a terminal.

set -uo pipefail

command="$(jq -r '.tool_input.command // empty' 2>/dev/null)"
[ -n "$command" ] || exit 0

# Which service does the command start, and on which port (an explicit override wins over the default).
port=""
service=""
if grep -Eq 'dotnet[[:space:]]+run[^|;&]*simulator/ScadaLab\.Simulator|dotnet[[:space:]]+[^|;&]*ScadaLab\.Simulator\.dll' <<<"$command"; then
    service="simulator"
    port="$(grep -Eo -- '--Simulator:Modbus:Port=[0-9]+' <<<"$command" | tail -n1 | cut -d= -f2)"
    port="${port:-5020}"
elif grep -Eq 'dotnet[[:space:]]+run[^|;&]*scada/ScadaLab\.Scada([[:space:]/]|$)|dotnet[[:space:]]+[^|;&]*ScadaLab\.Scada\.dll' <<<"$command"; then
    service="SCADA"
    port="$(grep -Eo -- '--urls[= ]+https?://[^ ]*:[0-9]+' <<<"$command" | tail -n1 | grep -Eo '[0-9]+$')"
    port="${port:-5059}"
else
    exit 0
fi

holders="$(ss -ltnpH "sport = :$port" 2>/dev/null)"
[ -n "$holders" ] || exit 0

pids="$(grep -Eo 'pid=[0-9]+' <<<"$holders" | cut -d= -f2 | sort -u)"
{
    echo "Port $port is already in use, so the $service would fail with \"address in use\"."
    if [ -n "$pids" ]; then
        for pid in $pids; do
            echo "  PID $pid: $(ps -o stat=,args= -p "$pid" 2>/dev/null | cut -c1-160)"
        done
        echo "State T means a paused process (Ctrl+Z): it ignores INT/TERM (COMMANDS.md, troubleshooting)."
    else
        echo "  The holder's PID is not visible (another user, or the host through Docker)."
    fi
    echo "Stop only a process you started yourself, by its PID; otherwise ask the user."
} >&2
exit 2
