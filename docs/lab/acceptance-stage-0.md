# Acceptance of stage 0

The checklist that decides whether stage 0 becomes `v0.1`. It turns the criteria of the [concept](../concept/01-concept.md#stage-0-walking-skeleton) into steps with a result; what a scenario teaches and why it behaves so stays on its [card](scenarios.md).

## How to use it

1. Check out the release candidate, a tag `v0.1-rc.N`. Write its name and the date under "Runs".
2. For the scenarios: predict first, then run (`AGENTS.md`, rule 6).
3. Result: `pass`, `fail` or `skip` with a reason. A failure becomes a row in [ai-review-findings.md](ai-review-findings.md) and its number goes into the Result column.
4. After a fix, set the next candidate and repeat the failed checks, part A, and whatever the fix touches.

**Accepted** when every check is `pass` and "Still missing" is empty. Then the same commit gets the tag `v0.1`.

Commands run in the repository root, the browser on the host.

## A. Automated

| # | Check | Expected | Result |
| --- | --- | --- | --- |
| A1 | GitHub → Actions, the run of the tagged commit | `.NET`, `Frontend` and `API client` are green | |
| A2 | `pnpm check:agents --build` in `frontend/` | Exit code 0. CI only builds the frontend, so its lint and unit tests are checked here | |

## B. The farm in Docker Compose

```bash
docker compose up -d --build
```

| # | Check | Expected | Result |
| --- | --- | --- | --- |
| B1 | Open <http://localhost:8080>. For the criterion itself: a machine with only Docker, a fresh clone, a clock | Eight turbines with live values within 2 minutes | |
| B2 | `docker compose ps` | 11 services running; only `web` has a port on the host, `127.0.0.1:8080` | |
| B3 | `docker compose exec web nc -zv wtg01 502` | `bad address`: web cannot see the field | |
| B4 | `docker compose exec web wget -qO- http://scada:8080/health` | `Healthy` | |
| B5 | On `/tags`, watch for a minute | Name, value with unit, update time and quality of every tag; the values change without a reload; the header says `Connected` | |
| B6 | S-01: `docker compose exec wtg03 dotnet ScadaLab.Simulator.dll ctl wind 8`, then `docker compose logs --tail 2 wtg03`; undo with `ctl wind auto` | 1965.1 kW in the log and on the screen, difference at most 0.1 kW; on the screen about 3 s after the command (up to 1 s for the model, under 2 s for the way to the screen) | |
| B7 | S-02 A: `docker compose stop wtg02`, wait 10 s, `docker compose start wtg02` | WTG02 `Bad` within 5 s, the last value stays marked as unreliable, never zero; the other seven stay `Good`; the header stays `Connected`; `Good` within 5 s after the start | |
| B8 | S-03: `docker compose exec wtg03 dotnet ScadaLab.Simulator.dll ctl freeze`, then `ctl unfreeze` | WTG03 alone `Uncertain` after about 3 polls, then `Good` | |
| B9 | S-02 B: `docker compose stop scada`, wait 40 s, `docker compose start scada`; do not reload | `Offline` at once, the last values under "Not live"; after 30 s a banner with `Try now`; `Connected` with fresh values at most about 30 s after the start | |
| B10 | S-02 C: stop `scada`, then `wtg02`; start `scada`, later `wtg02` | While the SCADA is down WTG02 keeps the quality it had; after its start WTG02 is `Bad`, then `Good` | |
| B11 | S-07: `docker compose pause scada`, wait 40 s, `docker compose unpause scada` | `Connected` for at most 10 s, then `Offline`; `Connected` by itself within about 30 s | |

At the end: `docker compose down`.

## C. One turbine, Modbus read directly

The gateway hides Modbus from the SCADA, so these run in the dev container with nothing else on port 5020.

| # | Check | Expected | Result |
| --- | --- | --- | --- |
| C1 | `scripts/scenarios.sh` | S-01, S-02, S-04, S-05 and S-06 on the device side: each matches the expectation the script prints; `mbpoll` and the simulator log differ by at most 0.1 kW | |
| C2 | `scripts/scenarios.sh --scada` | S-01–S-06 in the SCADA log: each matches the expectation the script prints | |
| C3 | Wireshark: an exchange captured as in [COMMANDS.md](../../COMMANDS.md#capture-and-dissect-traffic) | Function `03`, address `0`, quantity `2`; the four data bytes decode to the power in the log | |

## D. Accessibility (ADR-0016)

On Overview, Tags and Lab → faults. The Lab screen needs the Lab service, which is not in Compose: `scripts/dev.sh farm`.

| # | Check | Expected | Result |
| --- | --- | --- | --- |
| D1 | Keyboard only: `Tab`, `Shift+Tab`, `Enter`, the link "Skip to content" | Everything can be reached and used, the focus is always visible and is not lost after a command | |
| D2 | VoiceOver on, repeat B7 and B9 | It announces the lost turbine and the lost server, and does not read every new value | |
| D3 | Contrast of the `--hmi-*` tokens, in DevTools | Text at least 4.5:1, components and meaningful graphics 3:1 | |
| D4 | DevTools → Rendering → emulate `prefers-reduced-motion` and achromatopsia | Nothing blinks; quality can still be told without colour | |

## Still missing

Criteria of the concept that no check can pass yet:

- [ ] The Angular unit tests do not run in CI
- [ ] No screenshot in the README
- [ ] No LICENSE file, although the repository is already public; the choice is open ([open-questions.md](../open-questions.md))

## Runs

| Candidate | Date | Result | Failed checks |
| --- | --- | --- | --- |
