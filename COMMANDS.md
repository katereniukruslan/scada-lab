# Commands

How to build, run and check what exists today. Run everything in a terminal **inside the dev container** (`docs/dev-environment.md`): the path starts with `/workspaces/scada-lab`, and `which mbpoll` prints `/usr/bin/mbpoll`.

Only working commands are listed. A new service adds its section here in the same step that creates it.

| Service | Status |
| --- | --- |
| Simulator (`simulator/ScadaLab.Simulator`) | Available |
| SCADA server (`scada/ScadaLab.Scada`) | Available |
| Turbine operator gateway (`gateway/ScadaLab.TurbineGateway`) | Available |
| Lab service (`lab/ScadaLab.Lab`) | Available, development only |
| Frontend (`frontend/`) | Available |
| `docker compose` | Yes: the demo farm |

## Build and test

```bash
cd /workspaces/scada-lab
dotnet build      # expected: 0 Warning(s), 0 Error(s)
dotnet test       # expected: all tests passed
dotnet test --filter PowerCurveTests   # one test class
node scripts/check-invariants.mjs      # every rule of docs/invariants.md has a test; expected: "24 invariants, each with a test…"
```

`dotnet build` also writes the OpenAPI documents `scada/openapi/ScadaLab.Scada_access.json`, `scada/openapi/ScadaLab.Scada_telemetry.json`, `scada/openapi/ScadaLab.Scada_plant-structure.json`, `scada/openapi/ScadaLab.Scada_history.json`, `scada/openapi/ScadaLab.Scada_alarms.json` and `lab/openapi/ScadaLab.Lab_lab.json` (ADR-0015). They are generated: never edit them by hand. Check that `git diff scada/openapi/` shows only the contract change you expected.

## History database (ADR-0042)

The SCADA writes every tag change to `data/history.db` in its content root: `scada/ScadaLab.Scada/data/` with `dotnet run`. `History__File` sets another file. Expected in the log: `History: collecting … tags since …`. Deleting the file while the SCADA is stopped starts an empty history.

```bash
node scripts/history.mjs WTG01.ActivePower             # the last 15 minutes: quality, value range, gaps; --all for every change
# from Docker Compose: copy the folder first, the newest changes are in history.db-wal
docker cp scada-lab-scada-1:/data /tmp/history && node scripts/history.mjs WTG01.ActivePower --file=/tmp/history/history.db
```

The tables follow the classes in `scada/ScadaLab.History/Storage`. After changing one, generate a migration and read its SQL before committing; never edit a migration that is already on a server.

```bash
dotnet tool restore                                                   # once: dotnet-ef, the version in dotnet-tools.json
dotnet ef migrations add <Name> --project scada/ScadaLab.History --output-dir Storage/Migrations
dotnet ef migrations script --project scada/ScadaLab.History          # the SQL of all migrations
dotnet test --filter HistoryDbContextTests                            # fails if a class changed without a migration
```

## Log of alarms (ADR-0043)

The SCADA writes every transition of an alarm to `data/alarms.db` beside the history; `Operations__Alarms__File` sets another file. Deleting it while the SCADA is stopped forgets the alarms and their acknowledgements.

```bash
node scripts/alarms.mjs                                # the last 50 lines: time (UTC), alarm, condition, what happened, priority, state, number, who acknowledged
```

```bash
scripts/api.sh /alarms | jq                              # the list as it is now
scripts/api.sh "/alarms/log?limit=10" | jq               # what happened, the newest first
scripts/api.sh /alarms/WTG05.OverPower/acknowledge -i --json '{"number":1}'   # 204; 403 without the role Operator; 409 with an old number
```

Migrations as for the history, with `--project scada/ScadaLab.Operations --output-dir Alarms/Storage/Migrations`.

## Users (ADR-0044)

Users, sessions and the audit log are in `data/access.db`; `Access__File` sets another file. There is no first user and no default password. The commands need a built SCADA and work while it runs. Everything but the login and `/health` is closed: 401 without a session, 403 and an audit line without the permission.

```bash
scripts/users.sh add anna --name "Anna Nowak" --role Operator   # asks for the password twice, 12 characters or more; nothing is shown while typing
scripts/users.sh list
scripts/users.sh disable anna
scripts/users.sh audit                                          # who logged in and out, the last 50 lines
docker compose exec scada dotnet ScadaLab.Scada.dll users list                                    # the same in Docker Compose
```

```bash
scripts/api.sh login anna           # asks for the password; the session stays in ~/.cache/scada-lab/session, readable only by you
scripts/api.sh /session -i          # 200: the name and permissions; 401 without a session
scripts/api.sh /tags | jq           # any path under /api/v1; more arguments go to curl
scripts/api.sh logout
```

`scripts/hub-watch.mjs` and the tag pane of `scripts/dev.sh farm` use the same session. `SCADA_SESSION=/tmp/piotr scripts/api.sh …` is a second user at the same time.

Migrations as for the history, with `--project scada/ScadaLab.Access --output-dir Storage/Migrations`.

## Everything at once

```bash
scripts/dev.sh
```

Run it from a terminal on the Mac (Terminal, iTerm, Ghostty) for a window separate from VS Code, or from a terminal inside the dev container. On the Mac it finds the running dev container and opens the window inside it.

Expected: one Zellij window with three panes, `sim`, `scada` and `web`; after `Application bundle generation complete` in `web` the HMI is at http://localhost:4200 with live values.

| In the window | What happens |
| --- | --- |
| Click a pane | Focus that pane (the bar at the bottom shows the other keys) |
| Ctrl+C in a pane | Stops that process only (scenario S-02: the simulator) |
| Enter in a stopped pane | Starts the process again |
| Mouse wheel | Scrolls that pane's log |
| Close the window | The processes keep running; `scripts/dev.sh` returns to them |
| Ctrl+Q | Quits Zellij (it asks first): stops every process |

The layout is `scripts/dev-layout.kdl`: a new process is a new `pane` block there. The Mac browser reaches the ports through VS Code's port forwarding, so keep VS Code open with the dev container. `The dev container … is not running` — open the folder in VS Code (Reopen in Container) first. `zellij is not installed` — rebuild the dev container. A port already in use (an earlier `pnpm start` or SCADA still running in another terminal) fails that pane: stop the old process, then press Enter in the pane.

The demo farm through the turbine gateway (ADR-0034), in a session of its own (`scada-lab-farm`, layout `scripts/farm-layout.kdl`):

```bash
scripts/dev.sh farm
```

Expected: six panes. `lab` prints `Lab service on http://localhost:5061` (ADR-0035): the screen `http://localhost:4200/lab/faults` disconnects a turbine or calls a storm. `farm` shows the table of eight turbines with `up`; `gateway` prints `WTGnn: answering` for each; `scada (farm)` shows only quality and link changes (`Polling TurbineGateway at OPC UA …`, `quality Bad → Good`, `link down` / `link up`); `tags` is a table of the eight tags (name, quality, reason, value, source time) refreshed every second; `web` serves the HMI. Ctrl+C in `gateway` makes all eight tags `Bad (CommFailure)` with their last values within about 3 s, Enter brings them back. Both sessions use the same ports: run one at a time (Ctrl+Q in the other). The step-by-step version with expected output per fault: "SCADA server", farm profile.

Everything except the HMI, to run the Angular dev server yourself (`pnpm start` in `frontend/`):

```bash
scripts/dev.sh --no-web
scripts/dev.sh farm --no-web
```

Expected: the same window without the `web` pane. If that window is already running, the script returns to it as it is: run `scripts/dev.sh stop` first.

Stop everything, whichever window runs:

```bash
scripts/dev.sh stop
```

Expected: `stopping the window scada-lab-farm`, then `everything is stopped` (up to about 20 s). It also stops services of this repository started by hand or left behind on ports 5020–5027, 4840, 5059, 5061 and 4200. A program from elsewhere on such a port is only listed, not stopped (exit code 1).

## The HMI in kiosk mode

```bash
scripts/kiosk.sh              # on the Mac: the production build (:4300) if it runs, otherwise the dev server (:4200)
scripts/kiosk.sh 4200 /tags   # a port and a screen
```

Run it in a terminal on the Mac, with the HMI already running (`scripts/dev.sh`, or `pnpm build && pnpm serve:dist` in `frontend/`). Expected: Chrome opens full screen without tabs, address bar or menus, on `/overview`, like an operator workstation. Cmd+Q quits. It uses its own Chrome profile in `$TMPDIR/scada-lab-hmi-kiosk`, so your usual Chrome keeps running. `No HMI on …` — start the HMI first and keep VS Code open (it forwards the port). Chrome opens a normal window — another kiosk Chrome still holds the profile: quit it with Cmd+Q.

## The HMI through Chrome DevTools, for an agent

The [Chrome DevTools MCP server](https://github.com/ChromeDevTools/chrome-devtools-mcp) (BSD-3-Clause) lets Claude Code see the page: screenshots, console, network, performance. It runs in the dev container and controls a Chrome on the Mac.

```bash
scripts/debug-chrome.sh       # on the Mac: Chrome with the debugging port 9222 and its own empty profile
# once, in the dev container; 0.250.250.254 is host.docker.internal in OrbStack: Chrome refuses a host name here
claude mcp add chrome-devtools -- npx -y chrome-devtools-mcp@1.17.0 --browserUrl http://0.250.250.254:9222 --no-usage-statistics --no-performance-crux
```

Expected: `Chrome listens on 127.0.0.1:9222`; after a restart of Claude Code `/mcp` lists `chrome-devtools` as connected. The two last options stop the reports to Google. Do not sign in to anything in this Chrome: whoever reaches the port controls it.

## In VS Code: tasks and the debugger

The same commands, without typing them (`.vscode/tasks.json`, `.vscode/launch.json`):

| Where | What | Result |
| --- | --- | --- |
| Ctrl+Shift+B | `build` | The solution builds; errors appear in Problems |
| Terminal → Run Task… | `test`, `run: simulator`, `run: SCADA`, `run: simulator + SCADA` | Each run task in its own terminal panel; the last one opens both side by side |
| Run and Debug (Ctrl+Shift+D) → F5 | `Debug: simulator`, `Debug: SCADA`, `Debug: simulator + SCADA` | The process runs under the debugger: breakpoints, stepping, variables. With both, the debug toolbar lists two processes; stop one of them (e.g. the simulator for S-02) from there |

A breakpoint in `Quality/QualityRules.cs` (`Next`) during S-02 shows the step from `Good` to `Bad` value by value. While the SCADA stands on a breakpoint it does not poll, but the clock runs: if the first read after a long stop fails, the time on the breakpoint already counts towards `CommLossAfter`, and the value turns `Bad` at once.

## Simulator

One simulator per terminal. To restart: Ctrl+C in the same terminal, then arrow up and Enter.

```bash
dotnet run --project simulator/ScadaLab.Simulator
```

Expected log: `heartbeat 0` first, then `Modbus TCP server listening on port 5020, unit 1`, then one line per second.

### Settings on the command line

Everything after `--` overrides `appsettings.json` for this run. All settings: `simulator/README.md`.

| Run | Command | Expected power |
| --- | --- | --- |
| Constant wind 8 m/s, for exact checks | `dotnet run --project simulator/ScadaLab.Simulator -- --Simulator:Wind:StdDevMs=0` | 1965.1 kW, constant (type `3.6MW`) |
| The other turbine type | `... -- --Simulator:Turbine:Type=4.2MW --Simulator:Wind:StdDevMs=0` | 2292.6 kW, constant; log starts with `Turbine WTG01, type 4.2MW: rated 4200 kW` |
| Unknown turbine type | `... -- --Simulator:Turbine:Type=5MW` | Does not start: `OptionsValidationException`, "does not name an entry of Simulator:Turbine:Types" |
| Storm, above cut-out | `... -- --Simulator:Wind:MeanMs=27 --Simulator:Wind:StdDevMs=0` | 0 kW |
| Calm, below cut-in | `... -- --Simulator:Wind:MeanMs=2 --Simulator:Wind:StdDevMs=0` | 0 kW |
| Above rated | `... -- --Simulator:Wind:MeanMs=14 --Simulator:Wind:StdDevMs=0` | 3600 kW (4200 kW for `4.2MW`) |
| Repeatable random wind | `... -- --Simulator:Wind:Seed=42` | Same sequence every run |
| Invalid setting | `... -- --Simulator:Wind:StdDevMs=-1` | Does not start: `OptionsValidationException` |

The same through environment variables (the form Docker will use): `Simulator__Wind__MeanMs=14 dotnet run --project simulator/ScadaLab.Simulator`.

### Stop

| Key | Effect |
| --- | --- |
| Ctrl+C | Clean stop: the port closes, the process exits |
| Ctrl+Z | **Pause**, not stop: the process stays in memory and keeps port 5020. Continue with `fg`, list paused jobs with `jobs` |

## Wind farm: several turbines

One simulator process per turbine (ADR-0029), started from a farm list. Needs `yq` (installed by `.devcontainer/post-create.sh`; after adding it, rebuild the container).

```bash
scripts/farm.sh                                   # simulator/farms/demo-8.yaml: WTG01–WTG08, ports 5020–5027
scripts/farm.sh --follow                          # the same, plus every log line prefixed with [WTG03]
scripts/farm.sh simulator/farms/load-100.yaml     # 100 turbines, ports 5020–5119, about 1.5 GB (ADR-0029)
```

Expected: `building the simulator`, then a table `ID TYPE PORT PID STATE LOG` with `up` in every row, then nothing until something happens. Logs: `.farm/logs/<id>.log`. WTG01 keeps port 5020, so the SCADA and the UI work as with a single simulator.

| Action | Command | Expected |
| --- | --- | --- |
| Read two turbines | `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float -B -1 localhost`, the same with `-p 5027` | Two different values: own type, own wind (seeds differ) |
| Stop one turbine (S-09) | `kill <pid>` with the pid from the table | `WTG05 exited (code 0), port 5024 is closed`; the other ports still answer. `kill -9` imitates a crash: code 137 |
| Stop the farm | Ctrl+C | `stopping the farm`; no `ScadaLab.Simulator.dll` left in `pgrep -af ScadaLab.Simulator` |
| A port is busy | a simulator already runs on 5020 | `farm: port 5020 (WTG01) is already in use` before anything starts |
| A broken farm list | a repeated port or id, a missing field | `farm: <file>, turbine N: …` before anything starts |

The farm list is YAML, one line per turbine: `- { id: WTG01, type: 3.6MW, port: 5020, seed: 1 }`; `type` names an entry of `Simulator:Turbine:Types` (ADR-0030). The 100-turbine profile was generated with:

```bash
{ echo '# Load profile: …'; echo 'turbines:'; for i in $(seq 1 100); do printf '  - { id: WTG%03d, type: %s, port: %d, seed: %d }\n' $i $([ $i -le 50 ] && echo 3.6MW || echo 4.2MW) $((5019 + i)) $i; done; } > simulator/farms/load-100.yaml
```

Running the dll yourself: `dotnet simulator/ScadaLab.Simulator/bin/Debug/net11.0/ScadaLab.Simulator.dll` from the repository root fails with `Simulator:Turbine:Types needs at least one type…`: the host reads `appsettings.json` from its content root, the current directory by default. Set `DOTNET_CONTENTROOT` to the `bin` folder or `cd` into it (what `farm.sh` and `scenarios.sh` do).

## The whole farm in Docker Compose (ADR-0005)

```bash
docker compose up -d --build        # 8 turbines, gateway, SCADA, web; WEB_PORT=8081 before the command takes another port
docker compose ps                   # 11 services running, only web has a published port
docker compose exec web nc -zv wtg01 502                                # expected: bad address, web cannot see the field
docker compose stop wtg02                                               # Bad within 5 s; `start` brings it back
docker compose exec wtg03 dotnet ScadaLab.Simulator.dll ctl freeze      # Uncertain, this turbine only; `ctl unfreeze`
docker compose down                 # stop and remove the containers and networks; the history stays, `down -v` deletes it too
```

Expected: <http://localhost:8080> on the Mac shows eight turbines `Good`; from the dev container it is `http://host.docker.internal:8080`. The Lab screens find no Lab service here: it is for development only (ADR-0035). An empty answer on 8080 means something else holds the port on the Mac: VS Code may forward it to the dev container (tab Ports, "Stop Forwarding Port"), or `lsof -nP -iTCP:8080 -sTCP:LISTEN` on the Mac names the program.

`mbpoll` against WTG01 from the host, with the local simulators stopped (the same port): `docker compose -f compose.yaml -f compose.debug.yaml up -d`, then `mbpoll -m tcp -p 5020 …` on the Mac.

## Simulator image (ADR-0031)

One image for every turbine; the turbine's id, type and seed come from environment variables. Built in the dev container against the OrbStack engine.

```bash
scripts/sim-image.sh               # build scadalab/simulator:dev and export it to plant/images/simulator.tar.gz
scripts/sim-image.sh --no-export   # build only
docker run -d --rm --name sim-test -e Simulator__Turbine__Id=WTG05 -e Simulator__Turbine__Type=4.2MW -e Simulator__Wind__Seed=5 scadalab/simulator:dev
mbpoll -m tcp -p 502 -a 1 -r 1 -c 1 -t 4:float -B -1 $(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' sim-test)
docker stop sim-test
```

Expected: the script ends with `exported scadalab/simulator:dev (arm64) to plant/images/simulator.tar.gz (97M)` (size as of 2026-12-20, ASP.NET runtime). `docker logs sim-test` shows `Turbine WTG05, type 4.2MW` and `Modbus TCP server listening on port 502, unit 1`; `mbpoll` against the container's IP reads a power in kW. Inside the container Modbus uses 502, not 5020, and the process runs as the non-root user `app` (`docker exec sim-test id` → `uid=1654(app)`).

In the `plant` machine: `docker load -i /plant/images/simulator.tar.gz` → `Loaded image: scadalab/simulator:dev`.

## SCADA and gateway images

From the repository root, the same way as the simulator image. `docker compose build` builds them too:

```bash
docker build -f scada/ScadaLab.Scada/Dockerfile -t scadalab/scada:dev .
docker build -f gateway/ScadaLab.TurbineGateway/Dockerfile -t scadalab/turbine-gateway:dev .
```

Expected: both build without errors. The SCADA image listens on 8080 and does not start without a device: `ASPNETCORE_ENVIRONMENT=Farm` takes the farm behind the gateway, `Acquisition__OpcUa__Servers__0__EndpointUrl` says where the gateway is. The gateway listens on 4840; `Gateway__Host` must be the name its clients use.

## Simulator service port (ADR-0032)

Every simulator process has a service port: HTTP over a Unix domain socket, `/tmp/scadalab-sim/<turbine id>.sock` (WTG01 by default). It shows the turbine's state and switches controller faults while it runs. There is no TCP port: no other machine or container can reach it.

`scripts/sim` is the terminal client, grammar "command, then turbine" (as `./field` in the network lab); the turbine may be left out when only one runs, and its id is case-insensitive:

```bash
scripts/sim ls                 # every running turbine: ID TYPE WIND POWER HB FAULTS
scripts/sim status WTG03       # the state of one turbine
scripts/sim freeze WTG03       # 11:40:02 WTG03: freeze ON at heartbeat 415 (…); again: "already frozen since …"
scripts/sim watch WTG03        # one line a second, Ctrl+C stops
scripts/sim unfreeze WTG03
scripts/sim offline WTG03      # close its Modbus port: the SCADA loses it, the turbine runs on; back: scripts/sim online WTG03
scripts/sim wind WTG03 26      # hold the wind: above cut-out (25 m/s) the power drops to 0; 'auto' releases it
scripts/sim power WTG03 70     # make 70 % of the power the wind gives: below the normal zone on Overview (S-18); up to 130 %; 'full' restores it
scripts/sim help               # all commands; --json prints the service port's answer
```

Expected: `sim ls` lists every simulator on this machine (a farm too), a turbine that does not answer shows `no answer`. Without a turbine name and with several running: `several turbines run, name one (running: …)`, exit code 1. In a container: `docker exec <container> dotnet ScadaLab.Simulator.dll ctl status` (the container's turbine id comes from its environment).

The same requests with curl, for a look at the raw HTTP:

```bash
S=/tmp/scadalab-sim/WTG01.sock
curl -s --unix-socket $S http://sim/state | jq                        # id, type, wind, power, heartbeat, faults
curl -s --unix-socket $S -X POST http://sim/faults/freeze | jq .faults     # the controller logic freezes
curl -s --unix-socket $S -X DELETE http://sim/faults/freeze | jq .faults   # it runs again
curl -s --unix-socket $S -X PUT -H 'Content-Type: application/json' -d '{"speedMs":26}' http://sim/wind | jq .state.windHeldMs
curl -s --unix-socket $S -X DELETE http://sim/wind | jq .state.windHeldMs   # null: the model has the wind again
```

Expected: `"frozen": true` with `frozenSince`; the simulator log shows `warn: ScadaLab.Simulator.ServicePort` `Service port: freeze ON at heartbeat N`; `mbpoll … -r 10` returns the same heartbeat while frozen; after `DELETE` it moves again. A second `POST` changes nothing and logs nothing. In a farm every turbine has its own socket, named after its id. In a container the socket is inside the container (`/tmp/scadalab-sim/<id>.sock`), reached with `docker exec`. A second simulator with the same id refuses to start (`… belongs to a running simulator`); a socket left by `kill -9` is removed at the next start. `http://sim` is any host name: curl needs one, the socket decides where the request goes.

## The field in the plant machine (ADR-0031)

The wind farm field in Containerlab: a node per turbine, a switch per tower, RSTP rings, a probe where the SCADA will stand. It runs in the isolated OrbStack machine `plant`, not in the dev container; the full manual is `plant/README.md`, the scenarios S-10…S-15 are in `docs/lab/scenarios.md`.

```bash
cd /plant/field
./field deploy farms/farm-20.yaml   # 20 turbines, 4 rings; about 25 s
./field status                      # one line per turbine, then the standby port of every ring
./field topo                        # the rings as a diagram; ./field topo wtg03: the path to one turbine
./field cut wtg03                   # a fault: prints what it did, the cable, what the SCADA will see, how to undo
./field log -v 5                    # the last actions with their inner steps
./field destroy
```

Expected: after `deploy` every turbine answers in `status` and every ring has exactly one standby port (`discarding/Alternate`); a fault touches only its turbine (seen 2026-12-20).

## Turbine operator gateway (ADR-0034)

The OEM's gateway between the turbines and the plant SCADA: an OPC UA server on TCP 4840. It polls every turbine of its list over Modbus (`Gateway:Modbus:Turbines`, ports 5020–5027 = the demo-8 farm) once per second.

```bash
dotnet run --project gateway/ScadaLab.TurbineGateway
dotnet run --project gateway/ScadaLab.TurbineGateway -- --Gateway:Port=4941   # another port
```

Expected: `OPC UA server listening at (null).` (the stack 2.0.4 logs the URL as null); `ss -ltn | grep 4840` shows the port. On first start the stack creates the application certificates in `~/.local/share/scada-lab/turbine-gateway/pki`.

Look at it with UaExpert on the Mac (VS Code forwards port 4840 from the dev container): add the server `opc.tcp://localhost:4840`, security None, anonymous. Expected: `Objects/Turbines/WTG01 … WTG08`, each with `ActivePower` (kW) and `WindSpeed` (m/s). A running turbine: status `Good`, a value, SourceTimestamp = the gateway's poll time. A turbine that does not answer: `BadNoCommunication` and no value (NULL), never a zero. Before the first poll: `BadWaitingForInitialData`.

Start the farm first (`scripts/farm.sh`), then the gateway. The log names every change: `WTG03: answering`, `WTG03: no answer (…)`. Stop one turbine (`kill <pid>` from the farm table): only its variable turns `BadNoCommunication` at the next poll, and `Good` again after a restart.

Traffic: `tshark -i lo -f "tcp port 4840" -Y opcua` while a client connects (security None, so the messages are readable).

## SCADA server

Polls the devices of the `Acquisition` section and logs each tag with its quality. The device lists are per environment: `appsettings.Development.json` (the default `http` profile and the scenarios) reads WTG01 over Modbus, `appsettings.Farm.json` reads the farm through the turbine gateway over OPC UA; `appsettings.json` holds only the shared settings, so a start in another environment without a device list stops with `At least one Modbus device or OPC UA server is required.` Start the simulator first, in another terminal; the order does not matter for correctness — a SCADA started first shows `Bad (CommFailure)` until the simulator is up.

```bash
dotnet run --project scada/ScadaLab.Scada
```

Expected log: `Polling WTG01 at Modbus TCP localhost:5020, unit 1, every 00:00:01`, then `WTG01.ActivePower: quality Bad → Good (None), 1965.12 kW from … UTC`, then one line per second: `WTG01.ActivePower = 1965.12 kW, Good`.

The whole demo farm through the turbine gateway (ADR-0034, step 2) with the launch profile `farm`: start the farm (`scripts/farm.sh`), then the gateway (see "Turbine operator gateway"), then the SCADA. The SCADA knows no Modbus port of a turbine here: one OPC UA server `opc.tcp://localhost:4840` with sixteen tags, two per turbine, found by browse path `Turbines/WTGnn/ActivePower` and `…/WindSpeed`.

```bash
dotnet run --project scada/ScadaLab.Scada --launch-profile farm
```

Expected: one line `Polling TurbineGateway at OPC UA opc.tcp://localhost:4840, every 00:00:01`; `GET /api/v1/tags` returns sixteen tags, two per turbine, each `Good` once its turbine is up, with the `sourceTimestamp` of the gateway's poll (a few hundred ms before `receivedTimestamp`). Stopping one turbine makes only its two tags `Bad (DeviceUnreachable)` after about 3 s (the gateway reports `Bad_NoCommunication`). Stopping the gateway logs `TurbineGateway: link down (server state 4)` while it shuts down, then all tags turn `Bad (CommFailure)` with their last values; after a restart `TurbineGateway: link up` and `Good` within a few seconds. Not yet through the gateway: `scripts/sim freeze WTG03` keeps the tag `Good`, because the gateway does not pass the heartbeat on (step 1c). The OPC UA stack's own log is set to `Critical` in `appsettings.json`: during an outage it writes a stack trace per reconnect attempt; the adapter logs each link change once.

Current values over REST (ADR-0015, ADR-0018), in another terminal, after `scripts/api.sh login <login>` (see "Users"):

```bash
scripts/api.sh /tags | jq
scripts/api.sh "/history/tags/WTG01.ActivePower?from=$(date -u -d -15min +%FT%TZ)&to=$(date -u +%FT%TZ)&points=20" | jq   # the last 15 minutes in about 20 spans (ADR-0042)
# the same on screen: http://localhost:4200/trends?tag=WTG01.ActivePower&range=15m (15m, 1h, 6h, 24h, 48h)
scripts/api.sh /plant-structure | jq   # substation, feeders, turbines with rated power (ADR-0039)
```

Expected: `sequence` and two tags, `WTG01.ActivePower` and `WTG01.WindSpeed`, with `"quality": "Good"`, `"reason": "None"` and both timestamps. With the simulator stopped, within about 3 s: `"quality": "Bad"`, `"reason": "CommFailure"`, the last value and its timestamps unchanged.

Live changes over SignalR (the telemetry hub, `/hubs/telemetry`), printed with the SignalR protocol underneath:

```bash
node scripts/hub-watch.mjs          # add --raw to see the frames as they arrive
node scripts/hub-watch.mjs --topic=WTG03   # only the tags of one device
```

Expected: `handshake ok`, `subscribe to all: ok`, then about once a second one message: a line `#12 → #14  tags: 2` and one line per changed tag, `WTG01.ActivePower = 964.37 kW, Good (None), from WTG01 at …`. Each message starts at the number where the one before ended. A reading with the same value and quality prints nothing (report by exception, ADR-0006). Stop the simulator: within about 3 s every tag comes once as `… Bad (CommFailure)` with its last value, then silence until the link is back. The SCADA log shows `Broadcasting tag changes on /hubs/telemetry, telemetry hub 3.0.0` at start.

Is the server process up (for Docker and monitoring; it says nothing about the devices):

```bash
curl -i localhost:5059/health   # expected: HTTP/1.1 200 OK, with or without the simulator
```

### Scenarios against the SCADA (ADR-0002)

Change one setting on the command line after `--`; everything else stays as in `appsettings.json`.

| Scenario | How | Expected in the SCADA log |
| --- | --- | --- |
| S-02 Lost communication | Ctrl+C in the simulator's terminal, wait, start it again | About 3 s more of `Good` with the old value, then `Good → Bad (CommFailure)`, the value 1965.12 kW stays; after the restart `Bad → Good` by itself |
| S-03 The device hangs | Start the simulator with `-- --Simulator:Wind:StdDevMs=0 --Simulator:Faults:FreezeAfter=00:00:05` | After the simulator logs `Fault injected`, three polls later `Good → Uncertain (DeviceStale)`; the value still looks fine |
| S-04 Wrong address | `dotnet run --project scada/ScadaLab.Scada -- --Acquisition:Modbus:Devices:0:Tags:0:Address=100` | `Bad (ConfigError)` at once, `no data` |
| S-05 Wrong word order | `... -- --Acquisition:Modbus:Devices:0:Tags:0:WordOrder=LowWordFirst` | `1210204160 kW, Good` — data quality is about the link, not about the meaning of the number |
| S-06 Wrong Unit ID | `... -- --Acquisition:Modbus:Devices:0:UnitId=0` | `Bad (CommFailure)`, the same as a cut cable |
| Invalid configuration | `... -- --Acquisition:Modbus:Devices:0:Port=70000` | Does not start: `OptionsValidationException: Device 'WTG01': Port must be 1–65535.` |

## Read the simulator with mbpoll

Run in a second terminal while the simulator runs. Flags: `-m tcp` Modbus TCP, `-p` port, `-a` Unit ID, `-r` first register counted from 1 (`-r 1` is protocol address 0), `-c` number of values (for `float` one value = two registers), `-t 4` holding registers (function 03), `-B` high word first (ABCD; without it mbpoll reads CDAB), `-1` poll once. Without `-1` mbpoll polls every second until Ctrl+C.

| What | Command | Expected (wind 8 m/s constant) |
| --- | --- | --- |
| Active power, HR 40001–40002 | `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float -B -1 localhost` | `[1]: 1965.12` |
| Wind speed, HR 40003–40004 | `mbpoll -m tcp -p 5020 -a 1 -r 3 -c 1 -t 4:float -B -1 localhost` | The wind of the simulator log |
| Power as raw registers | `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 2 -t 4:hex -1 localhost` | `0x44F5`, `0xA3E3` |
| Heartbeat, HR 40010 | `mbpoll -m tcp -p 5020 -a 1 -r 10 -c 1 -t 4 -1 localhost` | Grows by one per second |
| Continuous polling, like a SCADA | `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float -B localhost` | A new line every second |

### Wrong requests (scenarios in `docs/lab/scenarios.md`)

| Mistake | Command | Expected |
| --- | --- | --- |
| Wrong word order (S-05) | `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float -1 localhost` | No error, wrong number: `-2.46406e-17` — almost zero, looks like a calm rather than an error |
| Address outside the map (S-04) | `mbpoll -m tcp -p 5020 -a 1 -r 101 -c 2 -t 4:hex -1 localhost` | `Illegal data address` (exception 02) |
| Input registers, function 04 | `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 3 -1 localhost` | `Illegal function` (exception 01) |
| Write, function 06 | `mbpoll -m tcp -p 5020 -a 1 -r 1 -t 4 localhost 1234` | `Illegal function` (exception 01) |
| Wrong Unit ID (S-06) | `mbpoll -m tcp -p 5020 -a 0 -r 1 -c 1 -t 4:hex -1 localhost` | About 1 s of silence, then `Connection timed out` |

## Run the lab scenarios with one script

```bash
scripts/scenarios.sh              # all week 1 scenarios: S-01, S-02, S-04, S-05, S-06 and a read-only check
scripts/scenarios.sh S-05 S-06    # only these
scripts/scenarios.sh --no-pause   # without waiting for Enter
scripts/scenarios.sh --scada      # SCADA side: S-01–S-06 through data quality, [scada] log next to [sim]
scripts/scenarios.sh --scada S-03 # one SCADA-side scenario
```

The script builds and starts its own simulator (wind frozen at 8 m/s) and shows both sides in one terminal: `[sim]` is the simulator log, `[client]` is what `mbpoll` received. Each scenario prints the Predict questions and waits for Enter, then runs, then prints the expected result to compare with. On exit it stops only its own simulator. It refuses to start if port 5020 is busy.

## Capture and dissect traffic

```bash
# terminal 2: capture while polling (Ctrl+C stops the capture)
sudo tshark -i lo -f "tcp port 5020" -w - > /tmp/modbus.pcapng
# terminal 3: generate traffic
mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float -B -1 localhost

# dissect: the saved capture in the repository or your own
tshark -r docs/research/modbus/captures/first-read.pcapng -d tcp.port==5020,mbtcp -V | less
```

`-d tcp.port==5020,mbtcp` tells tshark that port 5020 carries Modbus TCP; it recognises only port 502 by itself. The capture file can also be opened in Wireshark on the Mac.

## Frontend

```bash
cd /workspaces/scada-lab/frontend
pnpm install --frozen-lockfile   # restore the recorded dependencies; never edit pnpm-lock.yaml by hand
pnpm format               # Fix logical spacing and format TS, Angular HTML and CSS
pnpm format:check         # Check Prettier output without writing
pnpm format:styles        # Format CSS in apps and libraries
pnpm format:styles:check  # Check CSS formatting without writing
pnpm lint:styles          # Check CSS rules with Stylelint
pnpm lint                 # Stylelint, Prettier (TS, HTML, CSS) and Nx lint
pnpm check:cycles         # Madge: check TypeScript module cycles
pnpm check:agents         # Skills, Madge cycle scan, ESLint dependency direction, lint and HMI unit tests
pnpm check:agents --build # Also build HMI and inspect chunks
pnpm test      # expected: all tests passed (Vitest)
pnpm build     # expected: Application bundle generation complete, no warnings
pnpm serve:dist   # after pnpm build: serves dist/apps/hmi/browser on http://127.0.0.1:4300 (gzip, SPA routes, /api and /hubs to the SCADA on :5059 like pnpm start; SCADA_URL overrides) — for Lighthouse and the real bundle
pnpm start     # dev server on http://127.0.0.1:4200 (IPv4: VS Code forwards it; inside the container localhost is ::1)
pnpm api:generate   # after a contract change in scada/openapi/ or lab/openapi/: regenerate libs/api/generated/ (needs Java 21)
pnpm exec nx show projects                 # expected: domain-telemetry, api, hmi, scadalab (the root package.json; no targets)
pnpm exec nx test hmi --output-style=static --skip-nx-cache   # full test log, no cache
```

The scripts run through Nx (ADR-0020). Nx caches results and by default prints only a summary: a repeated `pnpm test` reports "cached" without running Vitest. Add `--output-style=static` to see the log and `--skip-nx-cache` to force a run. Nx analytics and Nx Cloud are off in `nx.json`.

`pnpm start`, `build`, `test` and `lint` first build the API client library into `dist/api` ("nx run api:build", "Library bundle generation complete"): the app declares `implicitDependencies: ["api"]` and the targets have `dependsOn: ["^build"]` in `nx.json`; from cache when nothing changed. No Java needed. `pnpm api:generate` (ADR-0019) deletes every folder under `libs/api/` and generates one per document listed in `openapitools.json`. Expected: exit code 0, one warning "OpenAPI 3.1 support is still in beta", and `git diff libs/api/` shows only what the contract change explains. The first run downloads the generator jar (version pinned in `openapitools.json`) from Maven Central.

`pnpm start` proxies `/api` and `/hubs` (WebSocket included) to the SCADA on `localhost:5059` (`frontend/apps/hmi/proxy.conf.json`), so the browser talks to one origin. Start the SCADA first, or calls to `/api` fail with 504/ECONNREFUSED in the dev server log.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `dotnet run` stays at `Building...` | Another simulator runs or is paused (Ctrl+Z) and holds the program file | Find it: `ps -eo pid,stat,args \| grep ScadaLab.Simulator`. `T` in `STAT` means paused: `fg` in its terminal, then Ctrl+C |
| `Address already in use` at start | Port 5020 is taken | `ss -ltnp \| grep 5020` shows who holds it; stop that simulator in its own terminal. Claude's commands are checked before start by the hook `.claude/hooks/guard_ports.sh` (ports 5020 and 5059), which names the PID |
| `Connection refused` in mbpoll | The simulator is not running or still starting | Start it, wait for `listening` |
| `Connection timed out` in mbpoll | Wrong Unit ID (`-a`), or the simulator is paused | Check `-a 1`; check `jobs` in the simulator's terminal |
| `mbpoll: command not found` | The terminal is on the Mac, not in the container | Open a terminal in VS Code connected to the dev container |
| `error CS…` with a file and a line | Compile error, `File.cs(line,column)` | Fix that line; the code is the key to search for |
| `pnpm start` prints `Cannot find module '@scadalab/api/telemetry'`; the browser keeps the old page | `pnpm build` ran while the dev server was up and recreated `dist/api`; the dev server rebuilt while it was missing and does not watch `dist/` | Save any source file in `apps/hmi` (or `touch` one) to trigger a rebuild, or restart `pnpm start`. While the dev server runs, check changes with `pnpm lint` and `pnpm test` |
