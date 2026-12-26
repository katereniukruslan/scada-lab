# Stage 0 — walking skeleton: work plan

Acceptance criteria: `docs/concept/01-concept.md`, section "Stage 0. Walking skeleton". Here is what is done and what is left; how it was done is in git and the ADRs.

## Done

- **Preparation:** dev container, solution, documentation, work process.
- **Week 1, simulator:** turbine model with tests, Modbus server, scenarios on the device side.
- **Week 2, acquisition:** decoding, quality rules, polling with reconnect, an integration test against the simulator's real server.
- **Week 3, API and screen:** snapshot and hub, generated client, tag table, shell, our own kit.

Moved here from later stages by the developer's decision, and working:

- the farm of 8 turbines, one process each, with a service port for faults (ADR-0029, 0030, 0032);
- the turbine operator gateway over OPC UA (ADR-0034);
- Overview by feeder with expected power (ADR-0039, 0040), the farm diagram and `/lab/faults` (ADR-0035, 0036);
- the field in Containerlab with the `field` CLI (ADR-0031).

## Left for the acceptance

- [ ] The HMI connects again by itself after a restart of the SCADA: the hub, the snapshot and the station layout retry (ADR-0025); left: S-02 B
- [ ] Scenarios S-01 and S-02 end to end, up to the screen; S-03, S-04 and S-06 against the SCADA log
- [ ] Known defects: `docs/lab/ai-review-findings.md`
- [ ] Accessibility pass (ADR-0016): live regions, keyboard, VoiceOver, contrast of the tokens
- [ ] A Modbus exchange captured in Wireshark and dissected (`docs/research/modbus/captures/`)

## Week 4. Docker, CI, release

Goal: `docker compose up` on a clean machine gives a live value at `http://localhost:8080` within 2 minutes.

- [ ] Dockerfiles for the SCADA, the gateway and web (nginx serves Angular and proxies `/api` and `/hubs`); the simulator has one
- [ ] `compose.yaml`: networks `field` (internal) and `app`, only web published; the `debug` network in the dev override (ADR-0005)
- [ ] Security headers in nginx: `frame-ancestors 'none'`, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`; try a strict CSP with Angular's component styles; `docker compose exec web nc -zv simulator 502` fails
- [ ] Cache headers in nginx: files with a hash in the name for a year (`immutable`), `index.html` checked every time (`no-cache`), fonts for a shorter time, their names have no hash. Check with Lighthouse (2026-12-25 on `serve:dist`, which sends none: 317 KiB)
- [ ] S-02 in compose: stop the simulator → Bad within 5 s, start → Good within 5 s
- [ ] GitHub Actions: build and tests of both sides, contract drift (`pnpm api:generate`, `git diff --exit-code`); a badge in the README
- [ ] A screenshot in the README and a 30–60 s video: stop, Bad, start, recovered
- [ ] Tag `v0.1`

## Open ends of the moved work

They do not block the acceptance unless the concept says so.

- [ ] Gateway: the frozen heartbeat (step 1c), an integration test over both hops (2b), its node in the field with two zones and a firewall
- [ ] Turbine model: farm wind, operating modes with restart hysteresis, rotor, pitch, temperatures, individual faults
- [ ] Field: the SCADA as a lab node, the rest of `plant/README.md`, "To do"
