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

- [ ] The HMI connects again by itself after a restart of the SCADA: the hub, the snapshot and the plant structure retry (ADR-0025); left: S-02 B
- [ ] Scenarios S-01 and S-02 end to end, up to the screen; S-03, S-04 and S-06 against the SCADA log
- [ ] Known defects: `docs/lab/ai-review-findings.md`
- [ ] Accessibility pass (ADR-0016): live regions, keyboard, VoiceOver, contrast of the tokens
- [ ] A Modbus exchange captured in Wireshark and dissected (`docs/research/modbus/captures/`)

## Week 4. Docker, CI, release

Goal: `docker compose up` on a clean machine gives a live value at `http://localhost:8080` within 2 minutes.

- [x] Dockerfiles for the SCADA, the gateway and web (nginx serves Angular and proxies `/api` and `/hubs`)
- [x] `compose.yaml`: the demo farm, networks `field` (internal) and `app`, only web published; the `debug` network in `compose.debug.yaml` (ADR-0005)
- [x] Security headers in nginx: done, with a strict CSP and a nonce for Angular's component styles; `docker compose exec web nc -zv wtg01 502` fails. HSTS moves to where TLS ends. Every screen opened in Chrome without a CSP violation (2026-12-26)
- [x] Cache headers in nginx: files with a hash in the name for a year (`immutable`), `index.html` checked every time (`no-cache`), fonts for a shorter time, their names have no hash. Checked in Chrome on 2026-12-26: a reload takes only the page and the API answers from the network
- [x] S-02 in compose: stop a turbine → Bad within 5 s, start → Good within 5 s (2026-12-26: 3.6 s and 0.8 s)
- [ ] GitHub Actions: .NET build and tests, the Angular build, contract drift and a badge in the README are there; left: the Angular unit tests, which the concept asks for
- [ ] A screenshot in the README and a 30–60 s video: stop, Bad, start, recovered
- [ ] Release candidate `v0.1-rc.1`, checked by the [acceptance checklist](../lab/acceptance-stage-0.md); the commit that passes gets the tag `v0.1`

## Open ends of the moved work

They do not block the acceptance unless the concept says so.

- [ ] Gateway: its node in the field with two zones and a firewall
- [ ] Turbine model: farm wind, operating modes with restart hysteresis, rotor, pitch, temperatures, individual faults
- [ ] Field: the SCADA as a lab node, the rest of `plant/README.md`, "To do"
