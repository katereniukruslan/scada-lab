#!/usr/bin/env bash
# Build the turbine simulator image and export it for the network lab (ADR-0031).
# The lab machine `plant` is isolated and sees only experiments/network-lab/ (at /lab), so the image travels
# as a file there, not through a registry. Load it inside `plant`: docker load -i /lab/images/simulator.tar.gz
#
# Usage: scripts/sim-image.sh [--no-export]
#   --no-export   only build the image (for local docker run)
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
IMAGE=scadalab/simulator:dev
OUT=$ROOT/experiments/network-lab/images/simulator.tar.gz

docker build -f "$ROOT/simulator/ScadaLab.Simulator/Dockerfile" -t "$IMAGE" "$ROOT"
[[ ${1:-} == --no-export ]] && exit 0

mkdir -p "$(dirname "$OUT")"
docker save "$IMAGE" | gzip >"$OUT.tmp"
mv "$OUT.tmp" "$OUT"
echo "exported $IMAGE ($(docker image inspect "$IMAGE" --format '{{.Architecture}}')) to ${OUT#"$ROOT"/} ($(du -h "$OUT" | cut -f1))"
