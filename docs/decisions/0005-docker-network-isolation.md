# 0005. Network isolation in docker compose

- Status: Accepted
- Date: 2026-12-12, last changed 2026-12-26

## Context

Industrial protocols (Modbus, IEC 104) have no authentication. In real plants they live in isolated networks (Purdue model, IEC 62443 zones and conduits). A public Modbus port is found by scanners within hours.

## Decision

- Network `field` with `internal: true`: simulators, the turbine gateway (ADR-0034) and the SCADA server only.
- Network `app`: SCADA server + web.
- Only web is published in `compose.yaml`, on `127.0.0.1` while there is no authentication. No field port is ever published there.
- Public deployment goes through Cloudflare Tunnel (no published ports) when we get there; only HTTPS is exposed and the public mode is view-only (NFR-06).

### Debug access to Modbus (amended 2026-12-12)

Docker silently ignores `ports:` for a container attached only to an `internal` network: no error, but no port either. Verified with Docker 29 on OrbStack: `docker port` printed nothing and the port refused connections, while the same container on a normal network was reachable. So "publish 5020 in the override" cannot work while the simulator sits only on `field`.

Debug access therefore uses two modes:

- **C — everyday development (weeks 1–3):** run the simulator in the dev container with `dotnet run`; it listens on 5020 directly. No Docker networking involved.
- **A — debugging the composed system:** `compose.debug.yaml` (dev only, never deployed) attaches WTG01 to an extra non-internal network `debug` and publishes `127.0.0.1:5020:502`. It is named on the command line; Compose would load a `compose.override.yaml` by itself, and a plain `docker compose up` would publish a field port. `compose.yaml` stays strictly isolated.

```yaml
# compose.debug.yaml
services:
  wtg01:
    networks: [field, debug]
    ports: ["127.0.0.1:5020:502"]
networks:
  debug: {}
```

Not chosen as the default: **B — jump host** (no published port; run `mbpoll` in a throwaway container attached to `field`). It mirrors real plants best, but GUI tools on the Mac cannot use it. Still worth knowing and showing.

## Consequences

- Published Docker ports bypass ufw — never publish field ports on a VPS.
- Mirrors the zone model, which is a good talking point.
- The `debug` network is a deliberate hole that exists only in the debug file and only on `127.0.0.1`.
- Modes A and C both use port 5020: run one at a time.
- From inside the dev container, a port bound to the host's `127.0.0.1` is reached as `host.docker.internal:5020`, not `localhost:5020` (verified on OrbStack; may differ on Docker Desktop). From the Mac it is `localhost:5020`.
