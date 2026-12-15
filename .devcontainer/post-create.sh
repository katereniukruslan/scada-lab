#!/usr/bin/env bash
# Runs once after the dev container is created.
set -euo pipefail

echo "==> Fixing ownership of named volumes"
sudo chown -R vscode:vscode /home/vscode/.claude /home/vscode/.nuget /home/vscode/.config/zellij

echo "==> Installing protocol tools: mbpoll (Modbus client), tshark (Wireshark CLI), netcat, jq"
sudo apt-get update -qq
echo "wireshark-common wireshark-common/install-setuid boolean false" | sudo debconf-set-selections
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends \
  mbpoll tshark netcat-openbsd jq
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
zellij --version
claude --version || true

echo "==> Done. Run 'claude' in the terminal to sign in to Claude Code."
