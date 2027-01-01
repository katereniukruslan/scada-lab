# 0045. Frontend behaviour and type modelling

- Status: Accepted
- Date: 2027-01-01
- Complements [ADR-0041](0041-frontend-architecture.md)

## Context

ADR-0041 locates the owner of a value. Inside that owner, a rule such as detecting a missing telemetry update can be hard to test if it also starts a request. Independent flags can also describe data that cannot exist, such as a stale reading without a previous value.

## Decision

Use **Functional Core, Imperative Shell** within the existing slices. Give a rule its inputs, including time when relevant, and return a value or decision. Angular and RxJS supply those inputs, run requests and own their lifetime. A signal store exposes named methods for user actions. Derive screen values from signals.

Use **algebraic data types (ADTs)** for correctness by design. Combine independent facts in products and express alternatives as sums. When an alternative determines which fields exist, use a discriminated union. Group values that are always present or absent together. Validate external assumptions at the boundary and preserve those guarantees in derived models.

Prefer the simplest TypeScript representation that excludes a concrete invalid state. Structural typing lets an operation accept just the fields it needs while callers pass an existing object. Keep read models flat when fields travel together. Introduce a separate runtime object when a part has independent use, identity or behaviour that warrants it.

Extract a function when a rule merits a scenario of its own. Simple assignments and short derivations can stay inline.

## Rejected

- **Mandatory reducers, dispatch and action objects.** A named store method already identifies the operation. A second vocabulary would make a click harder to trace.
- **Encoding every constraint in types.** Numeric relationships need runtime checks. Conditions that can change after rendering need another check at dispatch.
- **A separate View or synchronisation class for every feature.** A screen with one calculation or a store receiving complete lists may have no independent behaviour to extract.

## Consequences

Test decisions with plain values and test cancellation, subscriptions and rendering at their actual boundaries. Reviewers judge the split by the behaviour it makes easier to verify. See [worked examples](../frontend/architecture.md).
