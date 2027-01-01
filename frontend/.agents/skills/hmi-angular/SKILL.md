---
name: hmi-angular
description: Components, directives, templates, composition of the UI, busy buttons, forms and accessibility. Use before adding or changing a component, a directive, a template or a form.
---

# HMI components

Angular 22, standalone, zoneless, signals. Omit the default `OnPush`. Give each component a folder with `.component.ts`, `.template.html`, `.style.css` and tests. Keep diagram symbols in one `.symbol.ts`.

## Composing

Choose the smallest solution.

Before adding stateful DOM handlers, [replace the view mentally](../../../../docs/frontend/architecture.md#would-the-behaviour-survive-a-different-view). Use [GuardedClick](../../../../frontend/apps/hmi/src/app/ui/guarded-click/guarded-click.directive.ts) when a button can change target or meaning. Bind the target and requested operation as its key, including any setpoint. Exclude unrelated readings. Test mouse, held Space and Enter auto-repeat. Check both row replacement and a reused DOM node whose action key changes. Keep warning presentation in the consumer.

| Need | Use |
| --- | --- |
| Appearance | CSS class or attribute on native HTML |
| Behaviour | Directive on the native element (`hmiBusy`) |
| Shared directive behaviour | `hostDirectives` (`FieldValidity`) |
| Own markup | Component with `ng-content` for variations (`ScreenFrame`) |
| Setting for all children | Parent token as a last resort |

Group related fields as one input (`turbine`). Remove inputs constant across consumers. A third variant flag suggests splitting.

## Markup that repeats

Check [object identity](../../../../docs/frontend/data-flow.md#object-identity) for object-valued inputs in loops. Pass only the fields that determine the result to a pure pipe, as in `tag.name | trendParams`.

Prefer prepared values when several callbacks decide one action. See [AlarmView](../../../../docs/frontend/architecture.md#keep-a-component-or-extract-a-model). Keep layout-specific fields local.

Use `@for` for adjacent variants differing only in data. Write different actions explicitly (`TurbineFaults`). Track [identity](../../../../docs/frontend/data-flow.md#object-identity). Reuse substantial markup within a template via `ng-template`, watching its unchecked context. Across components extract a named part. Separate sibling control blocks with blank lines and keep `@let` beside its use.

## A screen and its parts

Screens read stores and the URL. Children receive inputs and emit intentions. A part always using the same store may inject it (`LoginForm`). Extract when the part owns distinct behaviour and removes more work than the new bindings add. Compare [Overview and Trends](../../../../docs/frontend/architecture.md#composition-and-lifetime) before adding a component-provided View.

## Buttons

- `[hmiBusy]` preserves focus and blocks clicks. The store decides [when waiting ends](../hmi-data-flow/SKILL.md#commands).
- `[disabled]` is for a lasting reason: nothing is selected, the turbine does not respond. It loses the focus. While data are stale for a moment use `[hmiBusy]`.
- Use `hmiKeepFocus` on a stable ancestor when a button disappears (`AlarmTable`).

## Forms

Use Signal Forms with a signal model and `[formRoot]`. Immediate single filters need no form. Put Zod rules and messages in `<name>-form.schema.ts` with `validateStandardSchema`. Validation does not apply transformations. Keep server refusals in the store.

Wrap native inputs in `label.hmi-field`. Use `ui/field` directives for `FormField` and `aria-invalid`. Add `aria-required="true"` explicitly.

## The operator

Support keyboard use and visible focus. Announce state changes only. Reserve space for the longest text and use “…” during loading. Show readings with `hmi-tag-value-display`. Pair deviation colour with shape or text (ADR-0016, ADR-0033, ADR-0037).

## Rejected

| Approach | Why |
| --- | --- |
| Disable during requests | Loses focus |
| Manual busy guards | Easy to omit |
| `(click.capture)` | Use `Renderer2.listen` with capture |
| Button wrappers | Duplicate native attributes |
| Other form modules | Duplicate form conventions |
