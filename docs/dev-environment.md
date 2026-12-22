# Development environment: dev container

All development happens inside the dev container: .NET, Node, Angular CLI, protocol tools and Claude Code live in the container; the Mac needs only VS Code and Docker (OrbStack). Configuration — `.devcontainer/`.

## What you need on the Mac

1. **OrbStack** (or Docker Desktop) — running.
2. **VS Code** + the **Dev Containers** extension (`ms-vscode-remote.remote-containers`).
3. Optional GUI tools on the host: **Wireshark** — works through forwarded ports. The third-party Modbus client is `mbpoll` inside the container (QModMaster has no official macOS build).

## How to open

1. Open the project folder in VS Code.
2. `Cmd+Shift+P` → **Dev Containers: Reopen in Container**. The first build takes a few minutes.
3. When the build finishes, run `claude` in the VS Code terminal (it is already inside the container) and sign in.
4. Check: `dotnet --version` (10.0.x), `node --version` (v22), `ng version`, `java -version` (21), `mbpoll -V`, `docker ps`.

After changing `.devcontainer/` — **Dev Containers: Rebuild Container**.

## What is inside

| Component | From | Why |
| --- | --- | --- |
| Ubuntu 24.04 (`devcontainers/base:noble`) | image | Base; user `vscode` (not root) |
| .NET 11 SDK | feature `dotnet:2` (ADR-0011, deviation) | Simulator, SCADA server, tests |
| Node 22 + Angular CLI 22 | feature `node:1` + post-create | Frontend |
| Java 21 (Microsoft Build of OpenJDK) | feature `java:1` | Only `pnpm api:generate`: openapi-generator is a Java program (ADR-0019). Building and running do not need it |
| Docker CLI (docker-outside-of-docker) | feature | `docker compose` through the host Docker (OrbStack) |
| GitHub CLI | feature | PRs, issues, Actions |
| Claude Code (CLI + VS Code extension) | feature `anthropics/.../claude-code:1.0` | Working with Claude right in the container |
| mbpoll | apt | Third-party Modbus client to check the simulator |
| tshark | apt | Command-line Wireshark: capture traffic to pcap |
| poppler-utils (GPL-2.0) | apt | `pdftotext`, `pdftoppm`: text and page images of standards in `docs/research/` (NUREG-0700) |
| netcat, jq | apt | Debugging ports and JSON |
| Zellij 0.46.1 (MIT) | post-create, pinned release + checksum | One window with every process in its own pane: `scripts/dev.sh` |
| yq 4.55.1 (MIT, mikefarah/yq) | post-create, pinned release + checksum | Reads the farm list for `scripts/farm.sh`. The Go yq, not the apt package `yq` (a Python jq wrapper) |

VS Code extensions are installed into the container automatically: C# Dev Kit, Angular Language Service, ESLint, Prettier, Docker, REST Client (for `.http`), Mermaid in markdown, EditorConfig.

## Persistent data

- `~/.claude` — named volume `claude-code-config-<id>` + `CLAUDE_CONFIG_DIR`: the Claude Code sign-in and settings survive a container rebuild.
- `~/.nuget/packages` — volume `scadalab-nuget`: NuGet packages are not downloaded again after a rebuild.
- `~/.config/zellij` — the folder `private/zellij/` of the project on the Mac (gitignored), mounted into the container: your personal Zellij settings (`config.kdl`: theme, keys) survive a rebuild, can be edited from either side and stay out of git. `initializeCommand` creates the folder on the Mac before the container starts; Zellij writes a default `config.kdl` there on its first start.
- The project code lives on the Mac and is mounted into the container: edits are visible on both sides at once.

## Ports

| Port | What | Note |
| --- | --- | --- |
| 4200 | Angular dev server (`ng serve`) | open in the Mac browser |
| 5059 | SCADA server (HTTP + SignalR) | a chosen port, set in `launchSettings.json` |
| 5020 | Simulator Modbus TCP | for tools on the Mac (Wireshark); the simulator listens on `0.0.0.0:5020` when started with `dotnet run` |

## Docker inside the container

The `docker` command inside the dev container controls the host Docker (OrbStack). So:

- `docker compose up` from the VS Code terminal starts services next to the dev container, not inside it;
- their published ports (e.g. web `:8080`) are reachable on the Mac as `localhost:8080` and from the dev container as `host.docker.internal:8080`;
- bind mounts in compose refer to host paths, not container paths — our compose has none, and image builds work as usual.

## Capturing traffic

Wireshark level without a GUI:

```bash
# capture the simulator's Modbus exchange on loopback inside the container
sudo tshark -i lo -f "tcp port 5020" -w docs/research/modbus/captures/first-read.pcapng
# in another terminal
mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float -B localhost
# dissect
tshark -r docs/research/modbus/captures/first-read.pcapng -d tcp.port==5020,mbtcp -V | less
```

The `.pcapng` file can then be opened in Wireshark on the Mac. The flag `-d tcp.port==5020,mbtcp` is needed because by default Wireshark recognises Modbus only on port 502.

## Troubleshooting

- **`docker: not reachable`** — OrbStack/Docker Desktop is not running on the Mac.
- **Claude Code asks to sign in after every rebuild** — check that `devcontainer.json` sets `CLAUDE_CONFIG_DIR` and the volume is mounted at `/home/vscode/.claude`.
- **The browser did not open when signing in to Claude Code** — copy the link from the terminal into the Mac browser and paste the code back into the terminal.
- **Permission errors on `~/.nuget` or `~/.claude`** — `sudo chown -R vscode:vscode ~/.nuget ~/.claude` (post-create does this, but it may be needed again after manual work with the volumes).
- **Apple Silicon** — the image and all features are multi-architecture (arm64), nothing to configure.
