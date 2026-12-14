# ui-kit

The adapter of the UI kit, Siemens iX (ADR-0022): the only project that imports `@siemens/ix*`.

- `src/index.ts` — the approved iX components (add one when `ui/` or `layout/` needs it) and `provideUiKit()`.
- `src/provide-ui-kit.ts` — registers the icons in use.
- `src/ui-kit.css` — iX styles, the light `community` theme, `--hmi-*` tokens mapped to iX tokens (ADR-0007). Listed in the app's `styles`.

Tags: `type:ui-kit`. Import it as `@scadalab/ui-kit`, only from the app's `ui/` and `layout/`.
