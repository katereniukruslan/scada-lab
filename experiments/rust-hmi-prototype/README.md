# Rust HMI Web Prototype

An isolated `egui`/`eframe` WASM client for checking the browser build, the SCADA REST snapshot and SignalR telemetry path. It does not replace the Angular HMI.

## Run

Prerequisites: Rust stable, the `wasm32-unknown-unknown` target and Trunk.

Start the simulator and SCADA in separate terminals from the repository root:

```bash
dotnet run --project simulator/ScadaLab.Simulator
dotnet run --project scada/ScadaLab.Scada
```

Then serve this prototype:

```bash
cd experiments/rust-hmi-prototype
trunk serve
```

Open `http://localhost:8090`. The Trunk dev server proxies `/api/` and the SignalR negotiate and WebSocket requests to the SCADA server on port 5059. If VS Code does not forward the port automatically, forward port 8090 from the Ports panel.

The shell has a header with the SignalR session label and sequence, plus sidebar navigation between `Overview` and `Telemetry`. Overview shows the live `WTG01.ActivePower` value, quality, last received time and a short trend. Telemetry shows the tag details and source timestamp. The client registers `TagChanged` before requesting `GET /api/v1/tags`, buffers intervening events, then applies only events with a sequence greater than the snapshot.

The screens and shell pieces are plain Rust UI functions composed with egui panels. This keeps the experiment small while letting us compare a component-like structure with Angular's shell and routed screens.

## Prototype limitation

The SignalR crate's WASM implementation does not expose the native disconnection handler. The label “SignalR session established” means the initial handshake succeeded; it is not a live transport health indicator. Automatic recovery and resynchronization after reconnect still need a separate design and browser test.
