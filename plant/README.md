# Plant

The physical world the SCADA works in: the wind farm's turbines, their switches and cables, and the power that can fail. It runs with [Containerlab](https://containerlab.dev/) (BSD-3-Clause) in an isolated OrbStack Linux machine named `plant`. The SCADA does not know that its source is a simulation (ADR-0031): it sees turbines at IP addresses that answer Modbus TCP.

- [How it works](#how-it-works)
- [Set up the machine](#set-up-the-machine-once)
- [Bring up the field](#bring-up-the-field)
- [Work with the field](#work-with-the-field)
- [Connect a SCADA or another client](#connect-a-scada-or-another-client)
- [What is different from a real farm](#what-is-different-from-a-real-farm)
- [To do](#to-do)
- [Isolation](#isolation)
- [Files](#files)

## How it works

```
 Mac
 ├── dev container        code, build, scripts/sim-image.sh ──► plant/images/simulator.tar.gz
 └── machine `plant`      sees only this folder, at /plant; its own Docker and Containerlab
     └── the field        (Containerlab lab `field`, network 10.10.1.0/24)

         probe (10.10.1.2) ── sub ═ sw01 ═ sw02 ═ sw03 ═ sw04 ═ back to sub      RSTP ring
                                    |      |      |      |
                                  wtg01  wtg02  wtg03  wtg04   10.10.1.11–14, Modbus TCP on 502
```

| In a real farm | In the field |
| --- | --- |
| A turbine controller | A container from our simulator image `scadalab/simulator:dev`: one turbine, one Modbus TCP server on port 502 |
| A switch in the tower base | A container with Open vSwitch (`sw01` …), one per turbine |
| The substation switch, where the control room connects | `sub`, the RSTP root of the ring |
| The fibre ring between the towers | veth links between the switches; RSTP keeps one port in standby |
| The SCADA server in the control room | `probe` today, a node with `mbpoll`; the SCADA itself later ([below](#connect-a-scada-or-another-client)) |
| Power loss, a cut cable, a bad link | `docker kill`, a switch port down, netem: the `field` CLI |
| An engineer's laptop at the turbine | `docker exec` into the turbine and the simulator's service port (ADR-0032) |

The farm is a list: turbine ids, types, wind seeds and the string each turbine belongs to. `field/farm.yaml` is the default (four turbines, one string); profiles live in `field/farms/`. `field/gen.sh` turns a list into the topology: **every string is its own ring**, and all rings meet at the substation switch `sub`, as in a real farm, where a few turbines share one cable string to the substation. A fault in one ring leaves the others alone.

```
              ┌ sub:eth3 ═ sw01 ═ sw02 ═ sw03 ═ sw04 ═ sub:eth2 ┐   string A (farms/farm-8.yaml)
 probe ── sub ┤
              └ sub:eth5 ═ sw05 ═ sw06 ═ sw07 ═ sw08 ═ sub:eth4 ┘   string B
```

| Profile | Turbines | Strings |
| --- | --- | --- |
| `farm.yaml` | 4 | 1 × 4: to learn and debug on |
| `farms/farm-8.yaml` | 8 (the concept's 31.2 MW farm) | 2 × 4 |
| `farms/farm-20.yaml` | 20 (78 MW): the working size | 4 × 5 |

Rings hold 4–5 turbines (developer's decision). All turbines share one network, `10.10.1.0/24`: a subnet per string would need a router, a later step. The same list runs as local processes in the dev container (`scripts/farm.sh plant/field/farms/farm-8.yaml`), without network or power faults.

## Set up the machine (once)

On the Mac:

```bash
orb create --isolated --mount <repo>/plant:/plant ubuntu plant   # sees only this folder
orb config set machine.plant.isolate_network true                  # no way to other machines and containers
orb restart plant
orb -m plant                                                       # a shell in the machine
```

In the machine:

```bash
curl -sL https://containerlab.dev/setup | sudo -E bash -s "all"   # Docker, Containerlab, gh
newgrp docker
containerlab version
docker info --format '{{.Name}} {{.DockerRootDir}}'               # Name: plant: its own engine, not OrbStack's
ls /plant                                                         # field  images  lib.sh  network-lab  README.md
```

Remove the machine and everything in it: `orb delete plant` (on the Mac).

## Bring up the field

1. **The simulator image.** In the dev container, after a change to the simulator:

   ```bash
   scripts/sim-image.sh     # exported scadalab/simulator:dev (arm64) to plant/images/simulator.tar.gz (97M)
   ```

   The machine is isolated and has no registry: the image travels as a file. In the machine:

   ```bash
   docker load -i /plant/images/simulator.tar.gz      # Loaded image: scadalab/simulator:dev
   ```

2. **The field.** In the machine:

   ```bash
   cd /plant/field
   ./field deploy                      # farm.yaml: generate if needed, start, address the turbines, wait for RSTP
   ./field deploy farms/farm-8.yaml    # another farm list
   ```

   Expected: every turbine `running`, `up`, a power in kW and a heartbeat; under the table one standby port per ring, for example `ring A: sw03:eth2 discarding/Alternate`. A deployed field has to be destroyed before another list is deployed. The first deploy pulls `alpine:3`, `ubuntu:24.04` and the yq image `mikefarah/yq:4.55.1` (MIT), which reads the farm list.

3. **A new image or a new list.** `./field destroy`, then `docker load …` and `./field deploy [list]` again. A changed list is picked up by `deploy` by itself.

## Work with the field

Turbines are named by id or node name, case ignored (`WTG03`, `wtg03`). Every fault command prints the time it acted, to set against what the SCADA saw. All times are UTC (`13:04:00Z`): the field, the turbines' own messages and the journal share one clock, the one a SCADA stores events in. Colours: green when all is well, yellow for "works, but watch it" (a standby port, an impaired cable), red for a fault; `NO_COLOR=1` turns them off.

**Look**

```bash
./field status           # one line per turbine: STR, POWER, LINK (switch side of its cable), kW, HB, FAULT / ERROR
./field topo             # the field as a diagram: every ring, its links, the standby port, cables and turbines
./field topo wtg03       # the path from the probe to one turbine: every node, its interfaces, bridges and cables
./field status wtg03     # the controller's own view: wind, power, heartbeat, faults
./field read wtg03       # one Modbus read from the probe, as the SCADA would read it
./field watch wtg03      # the controller's view, one line a second, Ctrl+C stops
docker logs -f clab-field-wtg03    # the turbine's log, its event log included
```

`ERR` in place of a power is the reason mbpoll gave; a connect nobody answers reads `connect timed out (no answer)`.

`./field topo` draws the field from one snapshot of every switch, taken at once:

```
  A sub:eth3 ══ sw01 ══ sw02 ══ sw03 ┄┄ sw04 ══ sw05 ══ sub:eth2
                 │       │       │       │       │
                WTG01   WTG02   WTG03   WTG04   WTG05
                on      on      on      on      on

  ══ forwarding  ┄┄ standby (RSTP discarding)  ·· learning  ✕✕ down    │ cable up  ┆ impaired  ✕ cut
```

`./field topo wtg03` draws the path a Modbus request takes, in the style of the network drawings of iximiuz Labs: a dashed frame is a node's network namespace, the small boxes in it are its interfaces (green in a node, blue on a switch), the wide magenta box a bridge. A cable leaves a box at the bottom and enters the next node's box at the top in the same column. The path goes round the ring the way RSTP lets it: forward from `sub:eth(2k+1)` up to the standby port, backward from `sub:eth(2k)` past it; switches in between are folded into one line. A cut cable is a red `✕`, an impaired one a yellow `┆`, a switched-off turbine a red frame. Part of it:

```
╭╌ sw03 ╌ tower base switch of WTG03 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╮
╎   ┌────────┐    ┌──────────────────────┐    ┌───┴────┐                           ╎
╎   │ eth3   ├┄┄┄┄┤ br0  OVS, RSTP       ├────┤ eth2   │ ring in: forwarding       ╎
╎   └────────┘    └──────────┬───────────┘    └────────┘                           ╎
╎   standby → sw04           │                                                     ╎
╎   discarding/alternate ┌───┴────┐ edge port: a turbine behind it, not a switch   ╎
╎                        │ eth1   │ forwarding                                     ╎
╎                        └───┬────┘                                                ╎
╰╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌┼╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╯
                             │ the turbine cable: a veth pair, sw03:eth1 ↔ wtg03:eth1, up
```

**Every command explains itself.** After a fault or a controller command, `field` draws the turbine cable as it is now and says, line by line: `what` it did and how, what it does to the `ring`, what the `SCADA` will see, and how to `undo` it. The explanations rest on what the lab showed (with the date) or on an ADR; what has not been observed yet says so. `-q` before the command keeps only the one line of what it did; the journal keeps the explanation either way.

```
13:04:00Z WTG07: cable cut at sw07:eth1 (both ends lose carrier)

    sw07                         wtg07
    ┌────────┐                   ┌────────┐
    │ eth1   ├─────── ✕ ─────────┤ eth1   │  cable down
    └────────┘                   └────────┘

  what   sw07 set its eth1 admin down. sw07:eth1 and wtg07:eth1 are the two ends of one veth pair, …
  ring   unchanged: eth1 is an edge port, a dead end with only the turbine behind it, …
  SCADA  no answer: the probe's connect times out (./field status says why). …
  undo   ./field repair WTG07
```

**What a command did, and the journal.** `-v` before any command prints every inner action with its node, exit code and time: what `cut` or `power-on` really runs.

```bash
./field -v cut wtg03
#   13:18:23Z  → sw03   ls /sys/class/net/eth1 ok  10 ms
#   13:18:23Z  → sw03   ip link set eth1 down ok  11 ms
#   13:18:23Z WTG03: cable cut at sw03:eth1 (both ends lose carrier)
./field log              # the last 20 actions: time, command, ok or failed, what it said
./field log -v 5         # the last 5, with the explanation and every inner step
```

Every command that changes the field (deploy, destroy, the faults, freeze, wind) adds one line to `field/field.jsonl` (gitignored), whether it worked or not: when, the command, the result, its message, its explanation and the inner steps. It is JSON Lines, one object per line, so a scenario UI can read the same file later.

**Physical faults.** They act on the node's lifecycle or on the switch side of the turbine's cable, never inside the simulator:

| Command | What happens | Expected in `./field status` |
| --- | --- | --- |
| `./field power-off wtg03` | `docker kill`: power lost, no clean stop | POWER `exited`, LINK `gone` (the cable died with the node), `ERR` |
| `./field shutdown wtg03` | `docker stop`: SIGTERM, the controller stops cleanly | as power-off; the log ends with `Application is shutting down...` |
| `./field power-on wtg03` | `docker start`, the cable laid again (`containerlab tools veth create`), the address set | `running`, `up`, a power; heartbeat from 0. The command prints the switch port's `ofport`: `-1` or empty means OVS did not pick the new port up |
| `./field cut wtg03` | `sw03:eth1` down: both ends lose carrier | LINK `down`, `ERR` |
| `./field silent wtg03` | netem `loss 100%` out of `sw03:eth1`, a drop filter into it: the port stays up, every frame vanishes | LINK `up`, FAULT `netem loss 100% + drop in`, `ERR` |
| `./field degrade wtg03 --delay 200ms --jitter 50ms --loss 5%` | netem on `sw03:eth1`, switch → turbine | FAULT shows the netem; reads slower, sometimes `ERR` |
| `./field repair wtg03` | undo cut, silent and degrade | back to normal |

**Controller faults.** They go through the turbine's service port (ADR-0032), the same words as `scripts/sim` in the dev container; the network is not involved:

| Command | What happens | Expected |
| --- | --- | --- |
| `./field freeze wtg03` | the controller logic stops; the Modbus server keeps answering with the last values | `freeze ON at heartbeat N`; in `./field status` the heartbeat stands still, LINK `up`, no `ERR` |
| `./field unfreeze wtg03` | the logic runs again | the heartbeat moves on from where it stopped |
| `./field wind wtg03 26` | the wind is held at 26 m/s, above cut-out (25 m/s): the protective stop | ACTIVE POWER 0, HB moves on; `./field status wtg03` shows `held by hand` |
| `./field wind wtg03 auto` | the wind model takes over again, from the held value | the wind drifts back to its mean |

Predict before each run: which error does the probe get after `power-off`, `cut` and `silent` (refused, timed out, no route to host), and how soon? After `freeze`, what does it read, and how does a SCADA tell it from a healthy turbine?

**Seen on 2026-12-20** (probe timeout 1 s):

- `power-off`, `cut` and `silent` all read `connect timed out (no answer)`. Unlike the local farm, where a stopped process answers `Connection refused` at once, a dead turbine in the field sends nothing. From Modbus alone the three look the same; only the switch port tells them apart (LINK `gone`, `down`, or `up` with a FAULT).
- `power-on`: OVS picked the re-laid interface up by name (`ofport 4`); the port was `discarding` for the first second, the turbine answered within 3 s, its heartbeat started again from 0.
- The kernel accepts the ingress drop: `silent` drops both directions.
- `degrade --delay 300ms`: `./field read` (two reads) took 1.3 s. With a 1 s timeout a delay of about 500 ms or more turns a slow link into `ERR`: the SCADA faces the same choice between a short timeout and a false loss (ADR-0002).
- Faults on a turbine port leave the ring alone: the standby port stays where it was.
- `wind 26` stops the power at once; `wind 24` brings rated power back at the next tick. A real turbine waits until the wind drops below its re-cut-in speed (23 m/s in our types) before it restarts; the simulator has no such hysteresis yet (it comes with the operating modes, `ReCutInMs`).
- `farms/farm-20.yaml` (4 rings of five): `./field deploy` took 24 s, all 20 turbines answered, one standby port per ring, each in the middle of its ring (`sw03:eth3`, `sw08:eth2`, `sw13:eth3`, `sw18:eth2`): the link farthest from the root `sub`. `free -h` in the machine: 3.7 GiB used of 7.8 GiB, a number for the whole OrbStack VM, the dev container included; `docker stats` is needed for the field's own share.
- On 20 turbines, `cut wtg07` and `power-off wtg13` took out one turbine each; the standby ports of all rings stayed where they were. After `power-on wtg13` the turbine did not answer yet 6 s later (with four turbines it answered within 3 s); two minutes later it ran with its heartbeat counted again from 0. How long it really needs is not measured yet (see To do).
- A `status` right after `wind wtg01 26` still read 3600 kW: the register changes at the next tick, as the command says. The next read showed 0 kW.
- The first deploy of four rings left rings B–D dead: the switch script added only `eth1`–`eth3` to its bridge, as in E3b, so `sub:eth4`–`eth9` stayed out (`disabled`). Every turbine behind them read `connect timed out` while being `running` and `up`; only the ring lines named the place. To the SCADA a fault at the substation looks the same as a silent turbine cable.
- A frozen turbine answers Modbus; only the heartbeat that stands still shows that its data is stale (ADR-0002: `Uncertain`, not `Bad`).

## Connect a SCADA or another client

What a client needs, per turbine (`docs/modbus-map.md`):

| | |
| --- | --- |
| Address | `10.10.1.(10 + N)` for turbine N in `farm.yaml`: WTG01 → 10.10.1.11; the full list is in `field/farm.tsv` after a deploy |
| Port, unit | 502, unit ID 1 |
| Active power | holding registers 40001–40002 (protocol address 0), float32, high word first (ABCD, ADR-0001), kW |
| Heartbeat | holding register 40010 (protocol address 9), uint16, +1 a second |

**Where a client can stand.** The field network exists only inside the machine, between the lab's containers: turbines drop their management `eth0` (lab rule from E1), and nothing routes `10.10.1.0/24` out of the lab. A client therefore has to be a node in the field, behind `sub`, as the control room is in a real farm.

- **Today: the probe.** `probe` (10.10.1.2, Ubuntu with `mbpoll`) stands where the SCADA will:

  ```bash
  ./field read wtg03
  docker exec clab-field-probe mbpoll -m tcp -a 1 -r 1 -c 1 -t 4:float -B -1 10.10.1.13   # the same by hand
  docker exec -it clab-field-probe bash                                                    # a shell in the control room
  ```

- **Not possible: the SCADA in the dev container or on the Mac.** Neither reaches `10.10.1.x`; and `isolate_network` keeps the machine from reaching the dev container. The SCADA reads a local farm there instead (`scripts/farm.sh`, `COMMANDS.md`).

- **Next: the SCADA as a field node** (step 3 of ADR-0031, not built yet). Planned shape: a SCADA image delivered like the simulator's, a node `scada` in the probe's place, its turbine list generated from the same `farm.yaml`. Open before it is built: how a browser on the Mac reaches the SCADA's web side without opening the field, and an nftables rule in the machine (see [Isolation](#isolation)). Status: `docs/plan/stage-0.md`, `docs/open-questions.md`.

## What is different from a real farm

The field models the network and the power of a farm, not its equipment. Known differences so far (the full list is planned with the simulator manual):

- **One flat network.** Every turbine and the probe share `10.10.1.0/24`, across all rings. A real farm separates networks: the turbine maker's network, the plant operator's network and a firewall between them (`docs/research/wind-turbine/notes.md`); subnets per string need a router.
- **No management network.** Real switches and controllers have a separate management path; here management is `docker exec` from the machine.
- **Switches are Open vSwitch with RSTP**, not industrial switches: no ring protocols such as MRP or ERPS, no VLANs yet.
- **A cable is a veth pair.** No physical layer: no attenuation, no CRC errors, no speed negotiation; `degrade` imitates a bad link with netem, one direction only.
- **The turbine is our simulator**, one register map, no real controller behaviour behind it (modes, trips, start-up sequence). See `simulator/README.md`.
- **Power loss is instant.** No UPS in the tower, no brownout, no boot time of real hardware: a container starts in seconds.

## To do

What the field does not do yet, in the order it is planned (developer's decision 2026-12-20: the 20-turbine profile first, the rest written down):

- **Profiles 16 and 100.** `farms/farm-16.yaml` (4 × 4) and `farms/farm-100.yaml` (20 × 5) for load tests of the SCADA and the frontend.
- **Measure the size.** Memory and deploy time at 50 and 100 turbines, and the field's own share at 20 with `docker stats` (a turbine container took 16–20 MiB, a switch 8–9 MiB at four turbines; deploy of 20 took 24 s); the machine has 7.8 GiB, shared with the dev container.
- **`power-on` measures the restart.** It waits for the turbine's first Modbus answer and prints how long it took, so restart time becomes a measurement.
- **A parallel `status`.** It reads the turbines one after another; with dead turbines every one costs the 1 s timeout, so 100 turbines need a parallel read.
- **`ring-cut` and `ring-repair`.** Break the ring itself between two switches (not a turbine's cable) and watch RSTP move the standby port, ring by ring.
- **The RSTP diameter.** Check the max age limit in IEEE 802.1D-2004 instead of quoting it from memory, then try one long ring of 20+ switches against rings of five.
- **Controller faults `hang` and `stuck`.** `hang`: Modbus accepts the connection and never answers (first check whether FluentModbus can stay silent); `stuck`: one value freezes while the heartbeat runs on.
- **Restart hysteresis after a storm stop.** Use `ReCutInMs` with the operating modes: a turbine stopped above cut-out restarts only below re-cut-in.
- **The SCADA as a field node** (step 3 of ADR-0031), with an nftables rule in the machine first: see [Connect a SCADA](#connect-a-scada-or-another-client).
- **Subnets per string**, behind a router at the substation, and the separation of the turbine maker's and the operator's networks.

Closer to reality: the differences listed in [What is different from a real farm](#what-is-different-from-a-real-farm) that can be removed or imitated (developer's request 2026-12-20). Each stays in that list until it is done.

- **A management network.** A second network (`10.20.x.x`) to the switches and turbines that `field` works through, with the SCADA not on it: cutting a data ring then leaves management alive, as in a plant with out-of-band management.
- **VLANs on the switches**, then an industrial ring protocol. Open vSwitch has VLANs. MRP (IEC 62439-2) may work with the Linux bridge (support since kernel 5.8, with an open-source user-space daemon, as far as known): to check before relying on it. ERPS (ITU-T G.8032) on Linux: unknown, to research.
- **A poorer cable**, imitated: CRC errors (netem `corrupt`), a flapping link (the port up and down in a loop), a slow link (tbf). Attenuation and speed negotiation stay out of reach.
- **The controller's behaviour**: operating modes, trips, the start-up sequence, restart hysteresis; after the research in `docs/research/wind-turbine/`.
- **Power that is not instant**: a boot time on `power-on` (the simulator waits before it answers), a UPS on `power-off` (the controller lives on for a while, the network goes at once). Brownouts are not modelled.

## Isolation

The machine plays the field zone (IEC 62443 zones and conduits): nothing should reach into it except the developer, and it should reach nothing it does not need. Measured on 2026-12-20, OrbStack docs: [isolated machines](https://docs.orbstack.dev/machines/isolated), [networking](https://docs.orbstack.dev/machines/network).

Settings: created with `--isolated` (no Mac files except the mount, no `mac` commands) and `orb config set machine.plant.isolate_network true` (on the Mac; takes effect after `orb restart plant`).

| Direction | State | How checked |
| --- | --- | --- |
| Machine → Mac files | only `/plant` (this folder); no `/mnt/mac` | `ls /mnt/mac` fails |
| Machine → macOS commands | blocked | `mac uname` → `dial: no such file or directory` |
| Machine → other machines and OrbStack containers | blocked | a TCP connect from the machine to a listener in the dev container: `blocked`, nothing arrived |
| Machine → internet | open (OrbStack cannot close it) | `curl -sI https://example.com` → `HTTP/2 200` |
| OrbStack containers → machine | **open**: `isolate_network` does not cover them | from the dev container: ports 80 and 502 answer `Connection refused`, so packets arrive |
| OrbStack containers → port 22 | OrbStack's own SSH server (`SSH-2.0-OrbStack`), not a process in the machine; public keys only, the key lives on the Mac (`~/.orbstack/ssh/`) | `ssh -v` from the dev container |
| Services in the machine | none: no TCP port listens | `sudo ss -ltnp` empty |
| LAN → Mac | nothing exposed: OrbStack listens on `127.0.0.1` / `[::1]` only; Remote Login is off | `lsof -nP -iTCP -sTCP:LISTEN` on the Mac |
| `/plant` | read-write (virtiofs) | `grep ' /plant ' /proc/mounts` |
| Lab nodes → outside | none once `eth0` is down | the topologies |

Residual risks and rules:

- **Containers reach the machine.** Harmless while nothing listens there. When services appear (the SCADA in the field), an nftables rule in the machine accepts inbound traffic only from what is allowed. OrbStack's SSH on port 22 probably sits outside the machine's network stack, out of reach of that rule: to check then.
- **Outbound internet stays open.** It is needed for `apt`, `apk` and images; lab nodes lose it with `eth0`. An egress firewall in the machine has to cover both OUTPUT and Docker's DOCKER-USER chain; postponed until something in the field must not reach out.
- **`/plant` is writable from the machine.** Generated topologies and `clab-*` folders need it. Rule: scripts in this folder run in the machine, not in the dev container, so a process in the field cannot change what runs outside it.
- **One kernel.** OrbStack machines and containers share one Linux kernel; the docs say isolated machines are not a full security boundary.

## Files

| Path | What |
| --- | --- |
| `field/field` | The CLI: deploy, status, topo, faults, log |
| `field/log.awk` | Prints the journal `field.jsonl` for a person (`field log`) |
| `field/farm.yaml`, `field/farms/` | Farm lists: the default and the profiles; the only files to edit for another farm |
| `field/gen.sh` | Generates `field.clab.yml` (the topology) and `farm.tsv` (id, node, switch, IP, type, seed, string; the list it came from) from a list; both gitignored |
| `field/ovs-switch.sh` | Turns a node into an RSTP switch with Open vSwitch (Apache-2.0) |
| `lib.sh` | Helpers shared by the scripts |
| `network-lab/` | Learning experiments E1–E3: one link, a switch triangle, a ring under STP and RSTP ([its README](network-lab/README.md)) |
| `images/` | The simulator image from `scripts/sim-image.sh` (gitignored) |

How the field works inside, for changing it:

- Turbine nodes run the image unchanged; it has no `ip`, `tc` or `curl` (ADR-0031). `field` sets a turbine's address and drops its `eth0` from a throwaway `alpine:3` container that joins the node's network namespace (`docker run --network container:clab-field-wtg01 --cap-add NET_ADMIN`).
- Switch ports: `eth1` = own turbine (an RSTP edge port), `eth2` = previous switch in the ring, `eth3` = next one. On `sub`: `eth1` = the probe, ring k on `eth(2k)` and `eth(2k+1)`; it limits every ring port to 1 Mbit/s (tbf) as a fuse against a broadcast storm.
- The silent failure drops both directions on the switch port; if the kernel refuses the ingress filter, `silent` says it works one way only.
