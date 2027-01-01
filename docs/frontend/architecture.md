# Frontend architecture

Start with the change an operator should see. Find its smallest existing owner, then decide what to extract. [ADR-0041](../decisions/0041-frontend-architecture.md) sets the boundaries. [ADR-0045](../decisions/0045-frontend-behaviour.md) explains the design choices. For subscriptions, commands and recovery use [data flow](data-flow.md).

| Decision | Keep the current design while… | Reconsider when… |
| --- | --- | --- |
| [Share code](#where-code-goes) | One screen needs the rule | A second consumer must change with it |
| [Extract a function](#functional-core-imperative-shell) | A method only connects inputs to an operation | You can predict several outcomes from plain inputs |
| [Introduce a union](#product-and-sum-types) | Absence is the only alternative | A choice changes which other fields are legal |
| [Extract a View](#composition-and-lifetime) | A local calculation prepares the display | Several actions coordinate the same query and previous result |
| [Move a provider](#provider-lifetime) | Its state disappears at the right moment | Another consumer needs the same state across navigation |

## Where code goes

Imports within `apps/hmi/src/app` follow these directions.

```text
feature → pattern, ui, domain, core
pattern → ui, domain, core
layout  → ui, domain, core
domain  → core
```

`app` configures DI and routes. `layout` owns the shell and login page. `core` owns shared infrastructure such as clocks and connections. Features do not import each other. Domains meet in a screen. `ui` has no domain types.

**What would make this code change?** Follow one reading from the server to a turbine tile. The same number passes through four places for different reasons.

| Change requested | Edit here | Why it belongs there |
| --- | --- | --- |
| The server changes the shape of a tag | `domain/telemetry/api` | Adapting the wire format once protects every consumer |
| Overview groups turbines differently | `feature/overview` | Other screens still need the same tags |
| All screens need new wording for a quality reason | `pattern/telemetry` | The wording depends on SCADA vocabulary shared across screens |
| All numbers need different alignment | `ui/value-display` | The same formatting works without knowing what a tag is |

**When to share.** Keep a one-screen part in its feature and a shell-only part in `layout/`. Move shared behaviour to the nearest common owner when a second consumer needs the same rule. Similar markup alone is weak evidence. Ask whether a change requested by one consumer should also apply to the other. If they can vary independently, sharing the rule would force each caller to configure the other's exceptions.

Keep a frame-only part in `layout`. The Gallery in `tmp` demonstrates the kit. Shared CSS lives in `src/styles` and test helpers in `src/testing`. `libs/api` holds the generated client. `libs/mimic` draws diagrams. Indicators own their SVG. Diagram symbols are SVG groups in `ui/symbols` with a separate entry point so importing UI controls does not load the symbols.

## Inside a slice

Import another slice through its `index.ts`. Keep files beside their consumer until sharing is necessary.

| Domain segment | Owns | Example |
| --- | --- | --- |
| `api/` | Server contract, parsing, mapping and stream adapters | `toTagSnapshot` |
| `model/` | Plain TypeScript types and domain rules | `TagValue.of` |
| `state/` | SignalStore, resources and synchronisation | `TelemetrySync` and `TelemetryStore` |
| `testing/` | Fakes | Controlled responses and feeds |

### Live data

`core/channels` manages transport. A domain owns the stream token and decides whether data are synchronised. A connected channel can still lack a snapshot. `core/requests` knows when to refresh through options supplied by the domain. Neither infrastructure slice imports the other. See [the read path](data-flow.md#telemetry).

## Functional core, imperative shell

**Which part can you decide on paper?** Suppose the HMI has a snapshot at sequence 10. Two messages both end at 12. Should the HMI fetch another snapshot?

| Incoming change | Decision | Why |
| --- | --- | --- |
| `previous = 8`, `sequence = 12` | Apply | The change overlaps the snapshot and carries newer data |
| `previous = 11`, `sequence = 12` | Start buffering and request a snapshot | The HMI has no way to reconstruct the missing change |
| `sequence = 10` | Ignore | The snapshot already covers the change |

Checking only whether the sequence jumped would discard a valid update in the first case. All three decisions use the same inputs and require no network. That is the **functional core**.

[TelemetrySync](../../frontend/apps/hmi/src/app/domain/telemetry/state/telemetry-sync.ts) returns a decision when the changes cannot be applied in order.

```ts
if (applied === 'gap') {
    return { state: start(), snapshot: 'now' };
}
```

[TelemetryStore](../../frontend/apps/hmi/src/app/domain/telemetry/state/telemetry.store.ts) reads the current state and acts on the decision. A gap requires an immediate snapshot. Buffer overflow returns `'retry'` so a burst cannot trigger repeated immediate requests.

```ts
if (snapshot === 'now') startOver(null);
```

The **imperative shell** owns the request, its cancellation and the store write. The [pure tests](../../frontend/apps/hmi/src/app/domain/telemetry/state/telemetry-sync.spec.ts) distinguish overlap from a gap. The [store tests](../../frontend/apps/hmi/src/app/domain/telemetry/state/telemetry.store.spec.ts) observe the requests. If comparing two sequences requires a fake HTTP client, extract the comparison.

**Where to stop.** Alarms receives whole lists. Choosing the newer one fits in the store. A separate `AlarmsSync` would leave the real timing issue untouched. [Cancellation](data-flow.md#choosing-an-rxjs-operator) belongs with the pending subscription.

For a second example, [nextRequest](../../frontend/apps/hmi/src/app/core/requests/next-request.ts) takes the outcome, visibility, failure count and random input. [refreshedResource](../../frontend/apps/hmi/src/app/core/requests/refreshed-resource.ts) supplies them and schedules the next read. This lets a test predict retry timing without waiting.

## Product and sum types

**Algebraic data types (ADTs).** List the combinations a type permits. Find a concrete impossible one and verify it against the contract. Choose the simplest type that rules it out. If several fields always exist together, make the group optional as a whole.

**Product (AND).** All four combinations in [AcknowledgeAction](../../frontend/apps/hmi/src/app/feature/alarms/alarm-view.ts) are valid.

```ts
interface AcknowledgeAction {
    readonly available: boolean;
    readonly pending: boolean;
}
```

Disconnect during a POST. The action becomes unavailable while still pending. A union of `ready | disabled | pending` loses that case. The surrounding `AcknowledgeAction | null` adds a fifth possibility, a hidden action.

**Sum (OR).** In [Loadable](../../frontend/apps/hmi/src/app/core/loadable/loadable.ts), the discriminant determines which fields exist.

```ts
export type Loadable<TData> =
    | { readonly state: 'loading' }
    | { readonly state: 'error'; readonly error: string }
    | { readonly state: 'result'; readonly value: TData }
    | { readonly state: 'stale'; readonly last: TData; readonly error: string | null };
```

TypeScript requires `last` in the stale branch. Reading `value` there fails to compile. [Tests](../../frontend/apps/hmi/src/app/core/loadable/loadable.spec.ts) verify recovery.

**Where to stop.** [FaultInjectionScreen](../../frontend/apps/hmi/src/app/feature/fault-injection/fault-injection-screen/fault-injection-screen.component.ts) needs only `signal<string | null>(null)` for selection. For a key function reading only alarm ID and number, structural typing lets `AlarmOccurrenceId` accept the original alarm without copying it.

### Where a type becomes trustworthy

Model shared constraints in C# first. When the generated union already expresses the states a screen needs, use it directly through the [domain API](../../frontend/apps/hmi/src/app/domain/lab/api/lab.api.ts). Add a mapper for a change of meaning or an invariant the contract cannot express.

Trace one impossible reading, a `Good` tag without a measurement. The generated REST client describes the expected shape at compile time. The [hub schema](../../frontend/apps/hmi/src/app/domain/telemetry/api/tag.schema.ts) checks individual fields at runtime. Both paths use [the mapper](../../frontend/apps/hmi/src/app/domain/telemetry/api/telemetry.mapper.ts) and `TagValue.of` to check combinations of quality, reason, timestamps and value. Only then can [the type and its tests](../../frontend/apps/hmi/src/app/domain/telemetry/model/tag.spec.ts) promise that a good reading has a number.

For alarms, REST passes the generated union directly to [the mapper](../../frontend/apps/hmi/src/app/domain/alarms/api/alarm.mapper.ts). SignalR first checks [unknown input](../../frontend/apps/hmi/src/app/domain/alarms/api/alarm.schema.ts). Both paths convert timestamps to dates and reject inconsistent lifecycle data or unsafe occurrence numbers before enabling acknowledgement.

## Composition and lifetime

**Split according to what must change together.** A long template alone tells you little about where the behaviour belongs.

| Proposed change | Decision in this project | Why |
| --- | --- | --- |
| Give Overview a View class | Keep the join in [OverviewScreen](../../frontend/apps/hmi/src/app/feature/overview/overview-screen/overview-screen.component.ts) | The screen reads two stores and derives a display. Another provider would mostly forward signals |
| Move turbine lookup into a store | Keep [overviewFeeders](../../frontend/apps/hmi/src/app/feature/overview/overview-feeders.ts) beside the screen | It combines two domains for this layout. Neither store should learn about the other |
| Give Trends a View class | Provide `TrendsView` on [TrendsScreen](../../frontend/apps/hmi/src/app/feature/trends/trends-screen/trends-screen.component.ts) | Zoom, navigation, URL parameters and history all coordinate the same chart. Its previous curve belongs to this screen instance |

The [chart example](data-flow.md#history) shows exactly which state belongs to this View. Check the [provider lifetime](#provider-lifetime) before sharing it across routes.

For a child component, name the interaction it owns and list the bindings the parent would gain. If the parent still performs every decision and now forwards six fields and three callbacks, reconsider the split. [Composition criteria](../../frontend/.agents/skills/hmi-angular/SKILL.md#a-screen-and-its-parts)

### Would the behaviour survive a different view?

Replace the alarm table with a card. Which rules would you have to copy? Give each one an owner that can survive the change.

| What must survive | Owner | Why |
| --- | --- | --- |
| Which occurrences need acknowledgement | Pure domain function | The rule applies even without a browser |
| Checking the latest list and pending requests before sending | Store | The list can change after rendering |
| Matching a pointer press to the intended action (ALARM-1) | Attribute directive on the native button | The gesture has its own state and works across layouts |
| Where the warning appears and how it reads | Component | A card and a table can present the same rejection differently |

Keep a simple click binding inline. Extract a directive when several DOM events implement one independently testable interaction. Start inside the feature. Apply [the sharing rule](#where-code-goes) separately when another feature needs it. Extract a component when the interaction also needs its own markup.

**Check action identity.** A card can reuse one button while selection changes. Pass a stable key such as `occurrence(alarm)` to the directive. Include the command if the button can switch actions. A gesture that starts on one key must never activate another, even on the same DOM node. Test that case in the directive. Keep a screen test verifying that replacing a row during a press sends no POST.

### Keep a component or extract a model?

Keep simple reads and cheap pure calls in templates. When several inputs decide one action, derive it in a screen `computed`. [AlarmView](../../frontend/apps/hmi/src/app/feature/alarms/alarm-view.ts) combines permission, availability and pending state. A card can reuse that decision. Reserve names like `AlarmRow` for table-specific behaviour. Rebuilding views preserves the original alarm reference and occurrence key. Profile before optimising allocations.

[TurbineFaults](../../frontend/apps/hmi/src/app/feature/fault-injection/turbine-faults/turbine-faults.template.html) spells out the connection and wind buttons because they perform different actions. Power steps use a loop because only the percentage changes. Similar CSS alone does not justify a configuration object with callbacks.

## Provider lifetime

Choose the smallest owner that survives every navigation where the data must persist.

| Boundary | Example | What to check |
| --- | --- | --- |
| Application | `SessionStore` | Login and plant routes need the same session |
| Shell route | [Channels and plant stores](../../frontend/apps/hmi/src/app/app.routes.ts) | Moving from Overview to Tags retains the same plant session. Leaving the shell ends it |
| Screen instance | [LabStore](../../frontend/apps/hmi/src/app/feature/fault-injection/fault-injection-screen/fault-injection-screen.component.ts), [TrendsView](../../frontend/apps/hmi/src/app/feature/trends/trends-screen/trends-screen.component.ts) | Leaving the screen discards its local selection or previous curve |

This app enables `withAutoCleanupInjectors()` in [app.config.ts](../../frontend/apps/hmi/src/app/app.config.ts). [ACCESS-4](../../frontend/apps/hmi/src/app/app.routes.spec.ts) observes injector destruction and a different telemetry store after login. Recheck that scenario before changing router configuration or moving a provider to root.

## Review a change

- Name the user action, what must survive it and what should disappear. What failure would justify a new abstraction?
- Test decisions with plain values, timing with controlled responses and focus with rendered components. [Test conventions](../../frontend/.agents/skills/hmi-unit-tests/SKILL.md) give the helpers.
- Verify quality and freshness separately on [failure](data-flow.md#when-something-fails). Use the [operator criteria](../../frontend/.agents/skills/hmi-angular/SKILL.md#the-operator) and [style guide](../../frontend/.agents/skills/hmi-styles/SKILL.md) for visual review.
- Report the relevant [invariant](../invariants.md) and its limits. A green check for a named test cannot prove a pointer interaction or contrast.
