#!/usr/bin/env bash
# The users of the SCADA and the audit log (ADR-0044), from the terminal. Works while the SCADA runs.
# It is the SCADA program itself with a command instead of the server: it opens no port and takes the same settings
# and the same data/access.db.
#
# Usage: scripts/users.sh list
#        scripts/users.sh add <login> --name <name> [--role Viewer|Operator|Engineer]...   asks for the password
#        scripts/users.sh disable <login>
#        scripts/users.sh audit                                                            the last 50 lines, UTC

set -euo pipefail

# The path of data/access.db is relative to the folder of the project.
cd "$(dirname "${BASH_SOURCE[0]}")/../scada/ScadaLab.Scada"

program=bin/Debug/net11.0/ScadaLab.Scada.dll
if [ ! -f "$program" ]; then
  echo "The SCADA is not built yet: run dotnet build first." >&2
  exit 1
fi

# Only the answer, without the messages of the database library.
export Logging__LogLevel__Default=Warning Logging__LogLevel__Microsoft=Warning

if [ "${1:-}" = audit ]; then
  exec dotnet "$program" "$@"
fi
exec dotnet "$program" users "$@"
