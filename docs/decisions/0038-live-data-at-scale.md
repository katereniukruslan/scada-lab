# 0038. Live data at scale: every stage carries only what is needed

- Status: Accepted (steps 1–2 done, step 3 on the server, step 4 ahead)
- Date: 2026-12-23

## Context

NFR-04 asks for 1,000 tags once a second. Today there are 8, one per turbine; the number grows with the signals of a turbine, not with turbines. The developer wants the path of a tag built for this now, before more signals are added to it. What the code does today:

- **Polling:** `DevicePoller` reads the tags of a device one after another, one request each. The whole farm is one device (the gateway), so 1,000 tags in a second leave 1 ms per request.
- **Hub:** one `TagChanged` per change, to every client, whatever screen is open.
- **Snapshot:** always all tags.
- **Browser store:** copies its tag map per message: 7.2 s for 10,000 changes over 10,000 tags, 14 ms in batches of 1,000 (ADR-0006, Deviations 2026-12-23).

What industry does: an OPC UA client subscribes and the server reports changes, optionally with a deadband, which is ignored when the status changes (OPC 10000-4, 5.13.1 and 7.22); Modbus clients read neighbouring registers in one request, at most 125 [APP 6.3]; Ignition reads tags in groups with their own rate and can use a fast rate only while a client shows the tag (Inductive Automation docs, "Tag Groups").

## Options considered

1. **Speed up the browser only** (batches in the store) — a few lines; polling stays the bottleneck and every screen still gets everything.
2. **OPC UA subscriptions first** — closest to industry; needs a second port for sources that report by themselves and new rules for silence, and does nothing for Modbus.
3. **Group reads first, then the contract of the hub, then OPC UA subscriptions** — each step works alone and is checked alone; the pull port and the quality rules stay until the last step.

## Decision

Option 3, in four steps, each finished and checked before the next:

1. **Group read.** `IDeviceReader` reads all tags of a device in one call. OPC UA: one Read with all nodes. Modbus: one request per block of neighbouring registers, never across a gap, because our device answers exception 02 there (`docs/modbus-map.md`). An outcome stays per tag: one bad node does not spoil the others.
2. **One hub message with many changes.** `TagsChanged { previous, sequence, changes[] }`: the server collects the changes of a short window. The client applies a message only if `previous` is the sequence it has, otherwise it asks for a snapshot.
3. **A screen receives only its tags.** The snapshot and the hub take the same selection. A client that receives a part of the tags sees holes in the global `sequence`; `previous` from step 2 is what tells "not for you" from "lost", so step 2 comes first. How a selection is written (by device, by signal, by names) is decided in step 3, with the turbine screen as its first user.
4. **OPC UA subscription with a deadband per tag** instead of the periodic Read, behind a second port for sources that report by themselves; IEC 104 will need the same one (stage 3).

Signals to try this on are the next ones of the register map (`WindSpeed`, `Mode`), added after step 1.

## Consequences

- Steps 2 and 3 break the contracts of the hub and extend the REST one: versions, changelogs, the Zod schema and the generated client change together (ADR-0018, ADR-0019).
- A deadband trades precision for traffic; history (stage 5) must not inherit the threshold of the screens without a decision.
- In step 4 silence becomes normal, so a dead link must be told by the keep-alive of the subscription, not by a failed read (ADR-0002).
- Verify: step 1 — a capture shows one Read, and one request per Modbus block, per period; a missing node leaves the other tags `Good`. Step 2 — a unit test for a lost message. Step 3 — two clients with different selections receive different messages. Step 4 — scenarios S-02 and S-03 through the gateway.

## Deviations

- 2026-12-23 — **step 1 done.** `IDeviceReader.ReadTagsAsync` returns an outcome per tag; a bug while decoding one tag is a new outcome, `ReadOutcome.Broken`, so it still affects that tag only (ADR-0002, D7). Modbus blocks are planned by `RegisterBlock`. Our addition: if a device rejects a block of several points, the points of that block are read one by one in the same poll, because the exception does not say which address is wrong. Checked with a gateway, a SCADA and three simulators on their own ports: a capture shows one Read for the link check and one for all tags per second; with one wrong browse path and one stopped turbine only those tags were `Bad`. How the library splits a Read above the server's `MaxNodesPerRead` is not checked yet.
- 2026-12-23 — **`WindSpeed` is the second signal of a turbine**, through the simulator (HR 2–3), the gateway and both SCADA configurations: 16 tags for the farm. The gateway reads power and wind in one request, so both are from one moment; its signals are a table (`TurbineSignal`). A capture shows one Modbus request of 4 registers instead of two, from the gateway and from a SCADA that reads the turbine directly, and one OPC UA Read of 16 nodes. In the gateway an exception still concerns the whole turbine, both signals.
- 2026-12-23 — **step 2 done: `TagsChanged`, telemetry hub 3.0.0.** The window is 100 ms, our choice; `ITagValues.Changes` gives lossless batches, and only the hub message drops the earlier of two changes of one tag. **Changed from the decision:** the client asks for a snapshot when `previous` is greater than its sequence, not whenever the two differ. A snapshot taken inside the window has a sequence between `previous` and `sequence`; nothing is lost then, and the values are absolute, so the message is applied. Checked with eight turbines, a gateway and a SCADA on their own ports: one message a second with 12–16 tags instead of as many messages, 15 messages in a row without a hole in the numbers, and a stopped turbine arrived as `Bad` with its last values.
- 2026-12-23 — **step 3, the server: a selection is a device.** One connection, topics inside it as SignalR groups: `Subscribe("WTG03")` or `Subscribe("all")`, and `GET /api/v1/tags?device=WTG03` for the snapshot. Topics are named after data, not after screens, so a new screen needs no change on the server. `previous` is kept per topic, and a message names its topic, because one connection may have several. Not chosen: a connection per screen (each would have its own reconnect and link state). A topic per signal (the power of all turbines, for Overview) waits until `all` is too much. Existing screens subscribe to `all`. Checked live: a client of `WTG03` received only its two tags, an unknown device was 404. The frontend part comes with the turbine screen.
