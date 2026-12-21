#!/usr/bin/env bash
# Runs once after the dev container is created.
set -euo pipefail

echo "==> Fixing ownership of named volumes"
sudo chown -R vscode:vscode /home/vscode/.claude /home/vscode/.nuget

echo "==> Installing protocol tools: mbpoll (Modbus client), tshark (Wireshark CLI), netcat, jq; poppler-utils (PDF text of standards)"
sudo apt-get update -qq
echo "wireshark-common wireshark-common/install-setuid boolean false" | sudo debconf-set-selections
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends \
  mbpoll tshark netcat-openbsd jq poppler-utils
sudo rm -rf /var/lib/apt/lists/*

echo "==> Installing Zellij (terminal workspace for scripts/dev.sh, MIT)"
# Pinned release; the checksums are the ones the release publishes for the binary (zellij-no-web-*.sha256sum).
# "no-web": without Zellij's built-in web server, which we do not use.
ZELLIJ_VERSION="0.46.1"
case "$(uname -m)" in
  aarch64) ZELLIJ_ARCH="aarch64"; ZELLIJ_SHA256="715e4f4eb0d3df9712f996a85e833aa49a5e6dee0ae6f8bc2c0a9f439111fecf" ;;
  x86_64) ZELLIJ_ARCH="x86_64"; ZELLIJ_SHA256="1d45bc1220ab1c5cc7b8279fa6bdb8f10c444085d943fa5711fcccf8b1bbbf6d" ;;
  *) echo "Zellij: no release for $(uname -m)" >&2; exit 1 ;;
esac
ZELLIJ_TMP="$(mktemp -d)"
curl -fsSL "https://github.com/zellij-org/zellij/releases/download/v${ZELLIJ_VERSION}/zellij-no-web-${ZELLIJ_ARCH}-unknown-linux-musl.tar.gz" \
  | tar -xz -C "$ZELLIJ_TMP"
echo "${ZELLIJ_SHA256}  ${ZELLIJ_TMP}/zellij" | sha256sum --check --quiet
sudo install -m 0755 "$ZELLIJ_TMP/zellij" /usr/local/bin/zellij
rm -rf "$ZELLIJ_TMP"

echo "==> Installing yq (YAML processor for scripts/farm.sh, mikefarah/yq, MIT)"
# The Go yq by Mike Farah, not the Python jq wrapper that Ubuntu 24.04 ships as the apt package "yq"
# (packages.ubuntu.com, noble/yq: kislyuk/yq 3.1.0); Ubuntu packages the Go one as "yq-go" only from 26.10.
# Pinned release; the SHA-256 values are the ones the release publishes in its "checksums" file.
YQ_VERSION="4.55.1"
case "$(uname -m)" in
  aarch64) YQ_ARCH="arm64"; YQ_SHA256="69d0349df0e6b6bcedc7261d4672c09169505fbbbce277e4a20dcec8ee7580e9" ;;
  x86_64) YQ_ARCH="amd64"; YQ_SHA256="6e92be74575f4a03255b0aff9f7fcba37071a26c955387d4f62ca21ed4e190e9" ;;
  *) echo "yq: no release for $(uname -m)" >&2; exit 1 ;;
esac
YQ_TMP="$(mktemp -d)"
curl -fsSL "https://github.com/mikefarah/yq/releases/download/v${YQ_VERSION}/yq_linux_${YQ_ARCH}" -o "$YQ_TMP/yq"
echo "${YQ_SHA256}  ${YQ_TMP}/yq" | sha256sum --check --quiet
sudo install -m 0755 "$YQ_TMP/yq" /usr/local/bin/yq
rm -rf "$YQ_TMP"

echo "==> Installing Angular CLI"
npm install -g @angular/cli@22 >/dev/null

echo "==> Versions"
dotnet --version
node --version
npm --version
ng version 2>/dev/null | grep -E "Angular CLI|Node" || true
docker --version || echo "docker: not reachable (is OrbStack / Docker Desktop running on the host?)"
mbpoll -V 2>/dev/null | head -1 || true
tshark --version | head -1
pdftotext -v 2>&1 | head -1
zellij --version
yq --version
claude --version || true

echo "==> Done. Run 'claude' in the terminal to sign in to Claude Code."
