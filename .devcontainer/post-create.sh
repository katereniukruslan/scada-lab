#!/usr/bin/env bash
# Runs once after the dev container is created.
set -euo pipefail

echo "==> Fixing ownership of named volumes"
sudo chown -R vscode:vscode /home/vscode/.claude /home/vscode/.nuget

echo "==> Installing protocol tools: mbpoll (Modbus client), tshark (Wireshark CLI), netcat, jq"
sudo apt-get update -qq
echo "wireshark-common wireshark-common/install-setuid boolean false" | sudo debconf-set-selections
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends \
  mbpoll tshark netcat-openbsd jq
sudo rm -rf /var/lib/apt/lists/*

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
claude --version || true

echo "==> Done. Run 'claude' in the terminal to sign in to Claude Code."
