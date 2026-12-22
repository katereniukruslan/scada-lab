# 0011. Development inside a dev container

- Status: Accepted
- Date: 2026-12-12

## Context

The project needs .NET 10, Node 22, Angular CLI, Docker CLI, protocol tools (mbpoll, tshark) and Claude Code. Installing all of this on the Mac makes the setup hard to reproduce and mixes project tooling with the host. Claude Code also runs commands; keeping them inside a container limits what they can touch.

## Options considered

1. Install everything on macOS — fastest start, drifts over time, not reproducible.
2. Dev container (VS Code Dev Containers + OrbStack) — reproducible, documented as code, same setup for CI later.

## Decision

Dev container based on `mcr.microsoft.com/devcontainers/base:noble` with features: .NET 10, Node 22, docker-outside-of-docker, GitHub CLI, Claude Code. Protocol tools via `post-create.sh`. Named volumes for `~/.claude` and the NuGet cache. See `docs/dev-environment.md`.

## Consequences

- `docker compose` inside the container drives the host Docker (OrbStack): services run next to the dev container; reach them via `host.docker.internal` from inside.
- GUI tools (Wireshark) run on the Mac and use forwarded ports (5020, 5059, 4200). The third-party Modbus client is `mbpoll` inside the container: QModMaster has no official macOS build.
- Claude Code runs as non-root user `vscode`; the workspace is bind-mounted, so its edits appear on the Mac immediately.

## Deviations

- 2026-12-14 — **Java 21** (feature `java:1`, Microsoft Build of OpenJDK, GPLv2 with Classpath Exception) for one task: generating the Angular API clients with openapi-generator, a Java program (ADR-0019). Nothing else in the build or at run time needs Java; the generated code is committed, so CI and the `web` image need Java only for the contract drift check.
- 2026-12-22 — the feature `dotnet:2` installs **.NET 11** instead of .NET 10 (ADR-0004, deviation). An existing container gets it with Rebuild Container, or without a rebuild with the official `dotnet-install.sh --channel 11.0 --install-dir /usr/share/dotnet` (MIT).
