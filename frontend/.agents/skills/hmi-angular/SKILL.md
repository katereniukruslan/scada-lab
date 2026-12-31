---
name: hmi-angular
description: Components, directives, templates, composition of the UI, busy buttons, forms and accessibility. Use before adding or changing a component, a directive, a template or a form.
---

# HMI components

Angular 22: standalone, signals, zoneless; `OnPush` is the default and is not written. Each component has its own folder with `.component.ts`, `.template.html`, `.style.css` and its tests. A diagram symbol keeps template and styles in one `.symbol.ts`.

In a template a blank line separates sibling `@if` and `@for` blocks from their neighbours, and `@let` lines stand together with what uses them.

## Composing

Take the first that is enough:

| Needed                                   | Use                                                         | Example                  |
| ---------------------------------------- | ----------------------------------------------------------- | ------------------------ |
| Only a look                              | A class or an attribute, and CSS                            | `hmi-button`, `hmi-card` |
| Behaviour on one element                 | A directive on the plain HTML element                       | `hmiBusy`                |
| The same behaviour in several directives | `hostDirectives`                                            | `FieldValidity`          |
| Markup of its own                        | A component; what differs inside comes through `ng-content` | `ScreenFrame`            |
| One setting for all children             | A token at the parent, last: it is hard to find             | none yet                 |

- The element stays a plain `<button>` or `<input>`: its attributes and events need no inputs of ours.
- **A third input that only shows, hides or selects a variant** says that the component should be taken apart.
- **An input that has one value everywhere** is not an input.
- **Values that belong together are one input:** `[turbine]`, not six of its fields.

## Markup that repeats

Two elements that differ only in their data are written once:

| Where they stand                    | Use                                                                                             | Example                                             |
| ----------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Side by side                        | A list in the class and `@for`; it also says which are shown                                    | `links` in `AlarmLog`, `actions` in `TurbineFaults` |
| In different places of one template | `<ng-template>` with `ngTemplateOutlet`, from about five lines: its context is not type checked | none yet                                            |
| In several components               | A component, when it has a name of its own                                                      | `TagValueDisplay`                                   |

`track` a name that stays: with a text that changes the button is made anew and loses the focus. Columns of a table and fields of a form are written out: each has its own content.

## A screen and its parts

The screen reads the address and the stores; a part gets `input` and says what the user did with `output` (`TrendsScreen`, `TrendFilter`). A part becomes a component when both are true:

1. It has a name of its own (filter, table, menu) and logic or services that the rest does not use.
2. The parent loses more than it gets back as bindings.

The number of lines is a reason to look, not to split. A part that takes the same store wherever it stands may inject it (`LoginForm`).

Data for one screen are a `computed` in it; a longer calculation is a pure function beside it (`overviewFeeders`). Only with many signals and actions they get a class, `<name>-view.ts` in the `providers` of the component (`TrendsView`).

## Buttons

| The button                        | Use                                                       |
| --------------------------------- | --------------------------------------------------------- |
| Waits for the result of its click | `[hmiBusy]`: the focus stays, a second click does nothing |
| Cannot act at all now             | `[disabled]`                                              |
| Goes away after its click         | Move the focus first: `table.focus()` in `AlarmTable`     |

What is on its way, the store knows: `busyKeys()`, skill `hmi-data-flow`.

## Forms

Signal Forms, also for a small form: the model is a signal, `[formRoot]` submits. A single control that applies at once, such as a filter, needs no form.

- **Rules and their texts** are a Zod schema in `<name>-form.schema.ts` beside the form, joined with `validateStandardSchema`. It only checks: `z.trim()` does not change the value.
- **A field** is a `<label class="hmi-field">` around a native input with a directive from `ui/field/` (`hmiTextInput`, `hmiPasswordInput`). It brings `FormField` and `aria-invalid`; compose a new kind of input the same way.
- **A required input** gets `aria-required="true"`: the schema does not tell it.
- **What the server refuses** stays in the store.

## The operator

- **Colour only for deviations** (ISA-101), and never alone: a shape, a text or a dash beside it.
- **Everything by keyboard;** the focus is seen and not lost. `aria-live` only for a change of state.
- **Nothing moves when data come** (ADR-0037): "…" for a value on its way, room for the longest text.
- **A number is shown with its quality:** `<hmi-tag-value-display>`.

Reasons: ADR-0016 (accessibility), ADR-0008 (diagrams), ADR-0033 (the look).

## Rejected

| Approach                                  | Why                                                                                      |
| ----------------------------------------- | ---------------------------------------------------------------------------------------- |
| `disabled` while a command runs           | A disabled button cannot keep the focus; who works by keyboard starts over               |
| `if (busy()) return` in every method      | One forgotten method sends two commands                                                  |
| `(click.capture)` in a template or `host` | Not Angular: Taiga UI adds it with a plugin. `Renderer2.listen` with `{ capture: true }` |
| A component around a button or an input   | Every attribute and event has to be passed through                                       |
| `FormsModule`, `ReactiveFormsModule`      | A second way to make a form                                                              |
