# Frontend data flow

Follow a read from the server through a domain API and its store or resource to the screen. Follow a click back through an output, a named store method and the API. The server confirms changes. Screens combine domains and derive presentation. See [architecture](architecture.md) for file placement and [provider lifetime](architecture.md#provider-lifetime).

## Ownership and reactivity

Can a value change while all its inputs stay the same? Selection can. Alarm counts cannot. In [AlarmsStore](../../frontend/apps/hmi/src/app/domain/alarms/state/alarms.store.ts) the header follows the list, including its freshness.

```ts
counts: computed(() => Loadable.map(alarms(), countByPriority)),
```

| Fact | Owner | Why |
| --- | --- | --- |
| Plant data shared across screens | SignalStore | One recovery process |
| Query with parameters | Resource per consumer | Independent refresh and cancellation |
| Tag, period, page | URL via `PAGE_URL` | Back and shared links restore the same view |
| Unsent text, hover, local selection | Form or component | Disappears with that screen |

## Object identity

A refresh gives WTG01 a new object. Keep the selection, update the reading and replace the acknowledgement button if the alarm worsened. Ask what should survive a refresh, a reorder and a replacement. Keys must also be unique among siblings.

| What survives | Key | Mistake to avoid |
| --- | --- | --- |
| Tag row and map entry | `tag.name` | Two tags can both read zero |
| Turbine or feeder | `id` | An array index follows the position. Look up the selected ID in the new list |
| Alarm row and pending action | `occurrence(alarm)` combines ID and number | An ID can survive a new occurrence |
| Alarm log entry | `line.id` | One occurrence produces several entries |
| History request | Tag and period | A range change requires a new read even for the same tag |

### References and equality

A key identifies the entity. A reference identifies a JavaScript object. Sequence orders updates within a connection. [TelemetrySync](../../frontend/apps/hmi/src/app/domain/telemetry/state/telemetry-sync.ts) copies the map before applying changes.

```ts
for (const tag of message.changes) {
    next.set(tag.name, tag);
}
```

The previous snapshot stays intact. A changed tag keeps its name and gets a new reference. [Angular signals](https://angular.dev/guide/signals) use `Object.is` by default. Mutating a map and publishing the same reference can hide a change. Equality by number alone would miss a transition from `Good` to `Bad` at the same reading.

Stable [tracking keys](https://angular.dev/guide/templates/control-flow) preserve rows. They cannot guarantee that child inputs skip work. Before optimising, measure delta application, projection and rendering separately with the same input.

For repeated bindings, identify which inputs actually change the result. A method returning a new object on every check can trigger work in a directive even when its DOM output stays unchanged. Use a pure pipe for a per-row transformation of explicit arguments. [TagTable](../../frontend/apps/hmi/src/app/feature/tags/tag-table/tag-table.template.html) passes only the name to [TrendParamsPipe](../../frontend/apps/hmi/src/app/feature/tags/tag-table/trend-params.pipe.ts). A new reading keeps the same RouterLink parameters. Test reference identity with `toBe` across unrelated updates and the new value when the key changes. Keep cheap primitive expressions inline.

## Choosing an Angular primitive

Start with the writer. If nobody can change the value independently, first try a derivation.

| Need | Use and location | Why here |
| --- | --- | --- |
| Select a turbine on this screen | `signal` in [FaultInjectionScreen](../../frontend/apps/hmi/src/app/feature/fault-injection/fault-injection-screen/fault-injection-screen.component.ts) | The operator can change selection without any new telemetry. Leaving the screen ends it |
| Let the diagram and panel change that selection | `model` in [FaultPanel](../../frontend/apps/hmi/src/app/feature/fault-injection/fault-panel/fault-panel.component.ts), bound to the parent's selection | Both edit the same value. Two local copies would need reconciliation |
| Show an alarm and ask for acknowledgement | `input` for facts and `output` for intent in [AlarmTable](../../frontend/apps/hmi/src/app/feature/alarms/alarm-table/alarm-table.component.ts) | The server may refuse. Two-way binding the alarm state would claim success too soon |
| Show header counts | `computed` in [AlarmsStore](../../frontend/apps/hmi/src/app/domain/alarms/state/alarms.store.ts) | The current list determines counts and freshness |
| Remember the curve during loading | `linkedSignal` in [TrendsView](../../frontend/apps/hmi/src/app/feature/trends/trends-screen/trends-view.ts) | The previous result matters. The current loading state alone has no curve |
| Draw outside Angular | `effect` in [TrendCanvas](../../frontend/apps/hmi/src/app/ui/trend-chart/trend-canvas/trend-canvas.component.ts) | The drawing library needs an imperative call. The component destroys the drawing when it leaves |
| Read history for a query | [tagHistoryResource](../../frontend/apps/hmi/src/app/domain/history/state/tag-history.resource.ts) per consumer | Each chart follows its own parameters and refresh schedule |
| Share one live list and its recovery | SignalStore at the [domain lifetime](#domains) | Table and header must agree on the latest accepted list |

## When the latest value is enough

[Telemetry](../../frontend/apps/hmi/src/app/domain/telemetry/api/live-telemetry-stream.ts) exposes a state signal and event streams. Two deltas before a render can affect different turbines. Apply both in order, then render the latest map once. The badge needs only the current connection state. The subscription needs every reconnect. [Angular interop](https://angular.dev/ecosystem/rxjs-interop) can collapse several writes to one emission through `toObservable`. Keep events in RxJS until their consequences are applied.

## Choosing an RxJS operator

Suppose B arrives while A is in flight. Decide which work is still valid before choosing the operator.

| Requirement | Operator | Decision in this HMI |
| --- | --- | --- |
| B replaces A | `switchMap` | [LabStore](../../frontend/apps/hmi/src/app/domain/lab/state/lab.store.ts) drops an older list read when a command triggers a new read |
| A and B may finish in either order | `mergeMap` | Acknowledgements for two occurrences can proceed independently. Track busy keys separately |
| B must wait and still be valid later | `concatMap` | Only for a real queue. Queuing a second operator click could execute an outdated intention |
| Ignore B while A runs | `exhaustMap` | Only if dropping B is acceptable. One global gate would discard an acknowledgement for a different alarm |

The last two are alternatives for comparison. See the [RxJS operator guide](https://rxjs.dev/guide/operators).

**Cancellation needs a reason.** [AlarmsStore](../../frontend/apps/hmi/src/app/domain/alarms/state/alarms.store.ts) cancels reads predating an unreadable push (`takeUntil`). The hub may go quiet. Schedule a GET with backoff, preserving the first deadline across invalid pushes. A valid list cancels the retry ([LIVE-1](../../frontend/apps/hmi/src/app/domain/alarms/state/alarms.store.spec.ts)).

## Domains

| Domain | Source and trigger | Lifetime |
| --- | --- | --- |
| Telemetry | Snapshot and hub deltas | Shell |
| Alarms | Full lists over REST and hub | Shell |
| Alarm log | REST, newest page refreshes on `AlarmLogWritten` and reconnect | Screen |
| Access | REST, session check every 30 s while visible, wake-up, unexpected 401 or another tab changing session | App |
| [Plant structure](../../frontend/apps/hmi/src/app/domain/plant-structure/state/plant-structure.store.ts) | Store shares a resource refreshed on reconnect | Shell |
| History | REST every 5 s while the period grows | Screen |
| [Lab](#lab) | REST on demand and visible polls | Screen |

`SessionStore` owns the session. Guards check `plant.read`. Buttons check permissions through `MAY`. The SCADA server enforces each permission (ADR-0044).

### Telemetry

```mermaid
flowchart LR
    rest["GET /api/v1/tags"] --> api[TelemetryApi]
    hub["/hubs/telemetry<br/>TagsChanged"] --> stream["TELEMETRY_STREAM<br/>Zod"]
    api -- snapshot --> store[TelemetryStore]
    stream -- changes --> store
    store -- "a gap: new snapshot" --> api
    store -- data --> screens["Overview, Tags,<br/>Trends, Fault injection"]
```

Replay deltas newer than the snapshot (ADR-0006). A [gap](architecture.md#functional-core-imperative-shell) or reconnect restarts immediately. Above 128 messages or 10,000 changes, cancel the request, discard buffered deltas and retry with backoff. Previous values stay stale until resynchronisation. Keep tags in a `Map` by name. Sort only displayed lists (`inNameOrder`).

**Read path.** [TelemetrySync](../../frontend/apps/hmi/src/app/domain/telemetry/state/telemetry-sync.ts) applies buffered changes. [TelemetryStore](../../frontend/apps/hmi/src/app/domain/telemetry/state/telemetry.store.ts) publishes the indexed tags with their freshness. [OverviewScreen](../../frontend/apps/hmi/src/app/feature/overview/overview-screen/overview-screen.component.ts) joins them with the structure inside its `feeders` computation.

```ts
const structure = Loadable.map(this.structureStore.structure(), ({ feeders }) =>
    overviewFeeders(feeders, lastKnownTags(telemetry)),
);
```

The lookup alone loses freshness. The same computation carries stale telemetry into the feeder result. [TurbineTile](../../frontend/apps/hmi/src/app/feature/overview/turbine-tile/turbine-tile.template.html) passes individual readings to `TagValueDisplay`. Check [Overview tests](../../frontend/apps/hmi/src/app/feature/overview/overview-screen/overview-screen.component.spec.ts) with fresh structure and stale telemetry, then reverse them.

### Alarms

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

**Which data does an action need?** Decide per action and source (CMD-3). Retry needs no previous value. Local inspection accepts `Loadable.hasValue` (result or stale) with a stale marker. Acknowledgement requires `Loadable.isCurrent` (result) on the alarm list. A reconnected channel alone cannot confirm an occurrence. Keep permissions, pending requests and tag quality separate.

The store passes current rows or `null` to `acknowledgeableOccurrences`. Both the button and dispatch call `canAcknowledge` because the list can change after rendering.

**Command path.** [AlarmTable](../../frontend/apps/hmi/src/app/feature/alarms/alarm-table/alarm-table.template.html) emits the row. [AlarmsScreen](../../frontend/apps/hmi/src/app/feature/alarms/alarms-screen/alarms-screen.template.html) delegates it.

```html
(acknowledged)="store.acknowledge($event)"
```

[AlarmsStore](../../frontend/apps/hmi/src/app/domain/alarms/state/alarms.store.ts) marks that occurrence pending. [AlarmsApi](../../frontend/apps/hmi/src/app/domain/alarms/api/alarms.api.ts) sends its ID and number.

```ts
return this.client.acknowledgeAlarm(id, { number });
```

Retry clears only that alarm ID’s failure. Ignore HTTP errors from superseded attempts. The log waits for `AlarmLogWritten` after persistence.

**Focus and completion.** [The table](../../frontend/apps/hmi/src/app/feature/alarms/alarm-table/alarm-table.template.html) tracks the same occurrence as the store. Focus number 5, then worsen the alarm. Reusing the button would let Enter send number 6. The server could accept it even though the operator focused 5.

| Next event after the click | Expected behaviour |
| --- | --- |
| HTTP succeeds first | Wait one request timeout for SignalR, then GET the list. After another timeout release the key and warn if unconfirmed. Never repeat POST |
| List confirms 5 first | Remove the button. A late timeout cannot contradict confirmation |
| List shows 6 instead | Give 6 its own action |
| HTTP times out first | Release the key and report an unknown outcome. Clear uncertainty when a list resolves 5 |
| Server refuses with 409 | Ask the operator to examine the changed alarm |
| New connection | Clear pending keys and restart the list and sequence comparison |

[Screen tests](../../frontend/apps/hmi/src/app/feature/alarms/alarms-screen/alarms-screen.component.spec.ts) cover [ALARM-1](../invariants.md). Mouse movement, press and click must target the same button. Touch starts at press. Keyboard activation follows focus.

### History

```mermaid
flowchart LR
    address["address: tag, period"] --> view[TrendsView] -- query --> resource[tagHistoryResource]
    rest["GET /api/v1/history/tags/{name}"] --> api[HistoryApi] --> resource
    resource -- "Loadable" --> view --> chart[Chart]
```

[TrendsView](../../frontend/apps/hmi/src/app/feature/trends/trends-screen/trends-view.ts) derives a query from the URL. [Period limits](../../frontend/apps/hmi/src/app/feature/trends/trend-period.ts) apply to gestures and typed links. Change the range and press Back. Both changes reload history. The old curve may stay visibly stale for the same tag. Changing tags must clear it immediately or the curve would have the wrong label.

```ts
computation: ({ tag, data }, previous) =>
    data.state === 'loading' && previous?.source.tag === tag ? Loadable.toStale(previous.value) : data,
```

See [both screen tests](../../frontend/apps/hmi/src/app/feature/trends/trends-screen/trends-screen.component.spec.ts). A closed period stops refreshing after success.

### Lab

[LabStore](../../frontend/apps/hmi/src/app/domain/lab/state/lab.store.ts) polls every 10 s while visible for external changes (ADR-0035). Skip ticks during reads. On wake mark previous data stale until refreshed. CMD-3 requires a current list and reachable simulator at display and dispatch regardless of telemetry.

Independent commands use `mergeMap`. Each stays busy through its follow-up read (`concat`). Explicit reads replace older reads (`switchMap`). [LabEndpoints](../../lab/ScadaLab.Lab/LabEndpoints.cs) rejects 400/404 before dispatch. Other errors leave the outcome unknown. Readback confirms state, never causation. Clear issues per turbine on its next command.

For [operational control](../research/operational-control/notes.md), separate intent, availability, execution and observation. The server enforces interlocks.

## When something fails

Keep persistent conditions visible. Use `hmi-screen-frame` for data errors and `*hmiLoaded` for placeholders.

Quality describes the measurement. Freshness describes the browser copy. A disconnected browser can hold a previously `Good` reading. Show `Bad` even while connected.

| Event | Visible result |
| --- | --- |
| Initial load | Reserve space with “…” and show the loading bar after 200 ms |
| First read fails | Explain in the screen status line and show “No data” |
| Refresh fails | Keep the last value visibly stale. An old empty list cannot establish that no alarms exist |
| Connection lost | Keep the screen. The header reports loss and adds a banner after 30 s. Reconnect leaves old values stale until synchronised |
| Bad quality | Show quality beside the last number, or missing data if never measured |
| Command fails | Report beside the action. Preserve the data state |

[Review every copy](../../frontend/apps/hmi/src/app/feature/fault-injection/fault-panel/fault-panel.template.html) outside `*hmiLoaded`, including the list and selected card (LIVE-2). Retry transient reads with backoff where supported. Cancellation cannot undo server work. Never automatically repeat a command (CMD-1).
