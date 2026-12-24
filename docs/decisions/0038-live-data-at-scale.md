# 0038. Live data at scale: every stage carries only what is needed

- Status: Accepted; steps 1 and 2 done, step 3 on the server, step 4 ahead
- Date: 2026-12-23

## Context

NFR-04 asks for 1,000 tags once a second. Tags were read one by one, so the gateway alone would have had 1 ms per request, and every change was a message to every browser.

## Decision

Four steps, each finished and checked before the next:

1. **Group read (done).** `IDeviceReader` reads all tags of a device in one call. OPC UA: one Read. Modbus: one request per block of neighbouring registers, at most 125 [APP 6.3], never across a gap, because our device answers exception 02 there. The outcome stays per tag; if a device rejects a block, its points are read one by one.
2. **One hub message with many changes (done).** `TagsChanged { topic, previous, sequence, changes }`, collected for 100 ms (our choice). `previous` greater than the client's sequence is a gap. A snapshot taken inside the window lies between the two numbers and loses nothing.
3. **A client gets only its tags (server done).** `Subscribe("WTG03")` or `Subscribe("all")`, and `GET /api/v1/tags?device=WTG03`. Topics are named after data, not after screens, and `previous` is kept per topic: that is what tells "not for you" from "lost". The first user will be the turbine screen.
4. **OPC UA subscriptions with a deadband per tag,** behind a second port for sources that report by themselves. IEC 104 will need the same one.

Measured with eight turbines: 16 tags take one Read, and one message a second instead of 12–16.

## Rejected

- **Only the browser made faster:** polling stays the bottleneck.
- **OPC UA subscriptions first:** the closest to industry, but it needs new rules for silence and does nothing for Modbus.
- **A connection per screen:** each would have its own reconnect and link state.

## Consequences

- In step 4 silence becomes normal, so a dead link must be told by the keep-alive of the subscription.
- A deadband trades precision for traffic; history must not inherit it without a decision.
- Not checked: how the library splits a Read above the server's `MaxNodesPerRead`.
