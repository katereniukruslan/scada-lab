# Frontend data flow

How data gets from the SCADA to a screen, and how an action gets back, layer by layer and for every domain. Where code goes and what may import what: [frontend-architecture.md](frontend-architecture.md).

## One direction

```mermaid
flowchart LR
    server[SCADA server]
    subgraph domain ["domain/name"]
        api["api/<br/>wire → model"]
        state["state/<br/>store or resource"]
    end
    component["component<br/>computed"]
    template[template]
    server -- "answer, message" --> api -- model --> state -- "Loadable" --> component --> template
    template -. event .-> component -. "store method" .-> state -. command .-> api -. request .-> server
```

- **Data go down, actions go up.** A screen never changes data itself: it asks the store, the store asks the server, and what the server says comes back the same way. The screen shows what is, not what the operator hoped for.
- **One owner.** Only a store changes its state (`patchState`); everybody else reads signals and is updated by them.
- **Domains do not know each other.** A screen, or `app.session.ts`, brings them together.

## Layers

| Layer | Gets | Gives | Does not know |
| --- | --- | --- | --- |
| `libs/api` (generated) | HTTP | Response types of the contract | The HMI |
| `core/channels` | SignalR | `LiveFeed<T>`: `state`, `connected`, `messages` | What the messages mean |
| `domain/*/api` | Response types, `unknown` from a hub | The model: dates as `Date`, only the fields the HMI needs | Who shows it |
| `domain/*/state` | The model, failures, the state of the connection | `Loadable<T>` in a signal, and methods for actions | Screens and addresses |
| Component | Signals of one or more stores, the address | `computed` for this screen | Where the data came from |
| `pattern`, `ui` | Values through inputs | Pixels, and events through outputs | `ui`: any domain |

REST answers are typed by the client generated from OpenAPI. Hub messages have no generated types and arrive as `unknown`, so a Zod schema checks each one.

## What belongs where

| Question | Place |
| --- | --- |
| Is it a fact about the plant or the user? | A store or a resource in `domain/` |
| Is it the same fact, prepared for one screen? | `computed` in the component |
| Would a colleague opening the link need it: tag, period, page? | The address |
| Is it typed, but not sent yet? | The form: the only place bound both ways |

A screen reads and changes its address with `PAGE_URL` (`core/navigation`; lint refuses `Router` and `ActivatedRoute` in `feature/`, `pattern/` and `domain/`), checks what it reads, since an address may be typed by hand, and gives it as a signal to a resource. A click changes the address, not the data. A store has no parameters: it is shared by all screens.

A screen derives with `computed`, or `linkedSignal` when the value before matters, and acts in a method. Lint refuses `effect` in `feature/` and `layout/`: a signal set in an effect is a copy that is late and may lose its `stale`. An effect is for a directive that leads out of Angular, such as a canvas. Lint also refuses `Subject` and `toObservable` there and in `pattern/`: a stream belongs in `domain/<name>/state`.

## Domains

| Domain | Source | Is updated | Commands | Lives as long as |
| --- | --- | --- | --- | --- |
| `telemetry` | REST and hub | The server sends changes | – | The shell |
| `alarms` | REST and hub | The server sends the whole list | Acknowledge | The shell |
| `alarms`, the log | REST | The newest page only: with `AlarmLogWritten` and a new connection | – | The screen |
| `access` | REST | Every 30 s, after a 401 to any request, and when another page logs in or out | Log in, log out | The application |
| `plant-structure` | REST | With every new connection | – | The shell |
| `history` | REST | Every 5 s while the period grows | – | The screen |
| `lab` | REST | After every command, and by a button | Faults | The screen |

The shell and a screen are routes, and their services go with them: after a logout no value and no open connection is left (`providers` in `app.routes.ts`). In the root is only what the login page needs too.

What needs no parameters and is shared is a store; a read with parameters is a resource (ADR-0041).

### telemetry

```mermaid
flowchart LR
    rest["GET /api/v1/tags"] --> api[TelemetryApi]
    hub["/hubs/telemetry<br/>TagsChanged"] --> stream["TELEMETRY_STREAM<br/>Zod"]
    api -- snapshot --> store[TelemetryStore]
    stream -- changes --> store
    store -- "a gap: new snapshot" --> api
    store -- data --> screens["Overview, Tags,<br/>Trends, Fault injection"]
```

Snapshot + sequence + deltas (ADR-0006): changes that arrive before the snapshot are kept, then those newer than it are applied. A missed `sequence` or a new connection starts over.

### alarms

```mermaid
flowchart LR
    rest["GET /api/v1/alarms"] --> api[AlarmsApi]
    hub["/hubs/alarms<br/>AlarmsChanged"] --> stream["ALARMS_STREAM<br/>Zod"]
    api --> store[AlarmsStore]
    stream -- "whole list" --> store
    store -- alarms --> screen[Alarms screen]
    store -- counts --> header[Header]
    screen -. "acknowledge(alarm)" .-> store
    store -. "POST …/acknowledge" .-> api
    address["address: before"] --> log[alarmLogResource]
    logRest["GET /api/v1/alarms/log"] --> log
    stream -- "AlarmLogWritten: read" --> log
    log --> screen
```

An acknowledgement does not change the list. The row waits until the hub sends a list in which the alarm is acknowledged, or until the server refuses.

### access

```mermaid
flowchart LR
    rest["GET /api/v1/session"] -- "401 = nobody" --> api[AccessApi] --> store[SessionStore]
    pages["SESSION_BROADCAST<br/>BroadcastChannel"] -- "login, logout: ask" --> store
    others["any request"] -- "401: ask" --> store
    store -- "loggedIn: reconnectOn" --> channels[ChannelRegistry]
    store -- session --> header["Header, login page"]
    store -- "may()" --> button["Acknowledge button"]
    store -- hasAccess --> routes["app.session.ts"]
    routes --> address["/login or the screen"]
    form["LoginForm, LoginStatus"] -. "logIn(), logOut()" .-> store
    store -. "POST, DELETE" .-> api
```

`SessionStore` knows who is logged in, `app.session.ts` where that leads. The hub is not asked about sessions: it carries data. Hiding a button is a courtesy: the server checks every request (ADR-0044).

### plant-structure

```mermaid
flowchart LR
    rest["GET /api/v1/plant-structure"] --> api[PlantStructureApi] --> store[PlantStructureStore]
    store -- structure --> overview[Overview]
    telemetry[TelemetryStore] -- data --> overview
```

Overview joins two domains in a `computed`: the structure says which turbines there are, telemetry what they do.

### history

```mermaid
flowchart LR
    address["address: tag, period"] --> view[TrendsView] -- query --> resource[tagHistoryResource]
    rest["GET /api/v1/history/tags/{name}"] --> api[HistoryApi] --> resource
    resource -- "Loadable" --> view --> chart[Chart]
```

The address is the state: a new tag or period changes it, and the resource starts over from `loading`. A period of the past is read once.

### lab

```mermaid
flowchart LR
    rest["GET /api/v1/lab/turbines"] --> api[LabApi] --> store[LabStore] -- turbines --> panel[Fault panel]
    panel -. "setOffline(), setWind(), setPower()" .-> store -. command .-> api
    store -- "after every command" --> api
```

Development only (ADR-0035). It speaks to the Lab service, not to the SCADA; what a fault does is seen in telemetry, as on a real plant.

## When something fails

The store does not throw; it changes the state of its data (`core/loadable`).

| What happened | `Loadable` becomes |
| --- | --- |
| A read failed, nothing was known | `error` with the reason |
| A read failed, data were known | `stale`: the last value and the reason (`Loadable.afterFailure`) |
| The connection is gone | Live data only (`staleUnlessConnected`): `stale`, or `error` when nothing was known |
| The connection is back, the new answer is on its way | `stale` without a reason (`Loadable.toStale`) |
| A command failed | Nothing: the reason is beside it (`acknowledgeError`, `changeError`, `failed` of the Lab) |

A failed read is repeated with growing pauses when that can help (ADR-0025); only the Lab waits for its button. A command is never repeated by itself: after a timeout nobody knows whether it was carried out.
