# Commands

How to build, run and check what exists today. Run everything in a terminal **inside the dev container** (`docs/dev-environment.md`): the path starts with `/workspaces/scada-lab`, and `which mbpoll` prints `/usr/bin/mbpoll`.

Only working commands are listed. A new service adds its section here in the same step that creates it.

| Service | Status |
| --- | --- |
| Simulator (`simulator/ScadaLab.Simulator`) | Available |
| SCADA server (`scada/ScadaLab.Scada`) | Not yet (week 2–3) |
| Frontend (`frontend/`) | Not yet (week 3) |
| `docker compose` | Not yet (week 4) |

## Build and test

```bash
cd /workspaces/scada-lab
dotnet build      # expected: 0 Warning(s), 0 Error(s)
dotnet test       # expected: all tests passed
dotnet test --filter PowerCurveTests   # one test class
```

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
| Constant wind 8 m/s, for exact checks | `dotnet run --project simulator/ScadaLab.Simulator -- --Simulator:Wind:StdDevMs=0` | 1026.5 kW, constant |
| Storm, above cut-out | `... -- --Simulator:Wind:MeanMs=27 --Simulator:Wind:StdDevMs=0` | 0 kW |
| Calm, below cut-in | `... -- --Simulator:Wind:MeanMs=2 --Simulator:Wind:StdDevMs=0` | 0 kW |
| Above rated | `... -- --Simulator:Wind:MeanMs=14 --Simulator:Wind:StdDevMs=0` | 3600 kW |
| Repeatable random wind | `... -- --Simulator:Wind:Seed=42` | Same sequence every run |
| Invalid setting | `... -- --Simulator:Wind:StdDevMs=-1` | Does not start: `OptionsValidationException` |

The same through environment variables (the form Docker will use): `Simulator__Wind__MeanMs=14 dotnet run --project simulator/ScadaLab.Simulator`.

### Stop

| Key | Effect |
| --- | --- |
| Ctrl+C | Clean stop: the port closes, the process exits |
| Ctrl+Z | **Pause**, not stop: the process stays in memory and keeps port 5020. Continue with `fg`, list paused jobs with `jobs` |

## Read the simulator with mbpoll

Run in a second terminal while the simulator runs. Flags: `-m tcp` Modbus TCP, `-p` port, `-a` Unit ID, `-r` first register counted from 1 (`-r 1` is protocol address 0), `-c` number of values (for `float` one value = two registers), `-t 4` holding registers (function 03), `-B` high word first (ABCD; without it mbpoll reads CDAB), `-1` poll once. Without `-1` mbpoll polls every second until Ctrl+C.

| What | Command | Expected (wind 8 m/s constant) |
| --- | --- | --- |
| Active power, HR 40001–40002 | `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float -B -1 localhost` | `[1]: 1026.46` |
| The same as raw registers | `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 2 -t 4:hex -1 localhost` | `0x4480`, `0x4E90` |
| Heartbeat, HR 40010 | `mbpoll -m tcp -p 5020 -a 1 -r 10 -c 1 -t 4 -1 localhost` | Grows by one per second |
| Continuous polling, like a SCADA | `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float -B localhost` | A new line every second |

### Wrong requests (scenarios in `docs/lab/scenarios.md`)

| Mistake | Command | Expected |
| --- | --- | --- |
| Wrong word order (S-05) | `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 4:float -1 localhost` | No error, wrong number: `1.2102e+09` |
| Address outside the map (S-04) | `mbpoll -m tcp -p 5020 -a 1 -r 101 -c 2 -t 4:hex -1 localhost` | `Illegal data address` (exception 02) |
| Input registers, function 04 | `mbpoll -m tcp -p 5020 -a 1 -r 1 -c 1 -t 3 -1 localhost` | `Illegal function` (exception 01) |
| Write, function 06 | `mbpoll -m tcp -p 5020 -a 1 -r 1 -t 4 localhost 1234` | `Illegal function` (exception 01) |
| Wrong Unit ID (S-06) | `mbpoll -m tcp -p 5020 -a 0 -r 1 -c 1 -t 4:hex -1 localhost` | About 1 s of silence, then `Connection timed out` |

## Run the lab scenarios with one script

```bash
scripts/scenarios.sh              # all week 1 scenarios: S-01, S-02, S-04, S-05, S-06 and a read-only check
scripts/scenarios.sh S-05 S-06    # only these
scripts/scenarios.sh --no-pause   # without waiting for Enter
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

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `dotnet run` stays at `Building...` | Another simulator runs or is paused (Ctrl+Z) and holds the program file | Find it: `ps -eo pid,stat,args \| grep ScadaLab.Simulator`. `T` in `STAT` means paused: `fg` in its terminal, then Ctrl+C |
| `Address already in use` at start | Port 5020 is taken | `ss -ltnp \| grep 5020` shows who holds it; stop that simulator in its own terminal |
| `Connection refused` in mbpoll | The simulator is not running or still starting | Start it, wait for `listening` |
| `Connection timed out` in mbpoll | Wrong Unit ID (`-a`), or the simulator is paused | Check `-a 1`; check `jobs` in the simulator's terminal |
| `mbpoll: command not found` | The terminal is on the Mac, not in the container | Open a terminal in VS Code connected to the dev container |
| `error CS…` with a file and a line | Compile error, `File.cs(line,column)` | Fix that line; the code is the key to search for |
