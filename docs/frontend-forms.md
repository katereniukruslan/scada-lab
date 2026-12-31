# Frontend forms

Signal Forms (`@angular/forms/signals`), also for a small form, so that there is one way: the model is a signal, `[formRoot]` submits.

- The rules and their texts are a Zod schema (`zod/mini`) in `<name>-form.schema.ts` beside the form, joined with `validateStandardSchema`.
- The schema only checks: a `z.trim()` does not change the value of the form. It also does not tell the field that it is required, so the input gets `aria-required="true"`.
- A field is a `<label class="hmi-field">` around a native input with a directive from `ui/field/`: `hmiTextInput`, `hmiPasswordInput`.
- The directive brings `FormField` and the shared behaviour (`FieldValidity`: `aria-invalid`) through `hostDirectives`, so do not import `FormField` itself: then a bare `<input [formField]>` does not compile.
- A new kind of input is composed the same way.
- Not `FormsModule` or `ReactiveFormsModule`; lint holds both.
- What the server refuses stays in the domain store.
- A single control that applies at once, such as a filter, needs no form.
