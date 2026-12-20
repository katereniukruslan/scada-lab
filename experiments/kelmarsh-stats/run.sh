#!/usr/bin/env bash
# Statistics of the Kelmarsh open wind farm dataset for docs/research/wind-turbine/signal-list.md.
# Downloads one yearly archive from Zenodo into data/ (gitignored), unpacks it, then prints
#   status.md  - event counts by status and IEC category, most frequent stop codes
#   ranges.md  - min, p1, p50, p99, max of every 10-minute mean column, six turbines together
#
# Usage: experiments/kelmarsh-stats/run.sh [file key=Kelmarsh_SCADA_2016_3082.zip]
#   File keys of the record: Kelmarsh_SCADA_<year>_<id>.zip, see https://zenodo.org/records/16807551
# Data: Kelmarsh wind farm data, Cubico Sustainable Investments Ltd, CC-BY-4.0, DOI 10.5281/zenodo.16807551
set -euo pipefail

KEY=${1:-Kelmarsh_SCADA_2016_3082.zip}
HERE=$(cd "$(dirname "$0")" && pwd)
DATA=$HERE/data
DIR=$DATA/${KEY%.zip}
mkdir -p "$DATA"

if [[ ! -f $DATA/$KEY ]]; then
  echo "downloading $KEY"
  curl -fsSL -A "research-client" "https://zenodo.org/api/records/16807551/files/$KEY/content" -o "$DATA/$KEY.part"
  mv "$DATA/$KEY.part" "$DATA/$KEY"
fi
[[ -d $DIR ]] || unzip -q "$DATA/$KEY" -d "$DIR"

node "$HERE/status.mjs" "$DIR"/Status_*.csv >"$DIR/status.md"
node --max-old-space-size=4096 "$HERE/ranges.mjs" "$DIR"/Turbine_Data_*.csv >"$DIR/ranges.md"
echo "written: $DIR/status.md, $DIR/ranges.md"
