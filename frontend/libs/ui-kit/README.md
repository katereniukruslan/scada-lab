# ui-kit

The adapter of the UI kit, Siemens iX (ADR-0022): the only project that imports `@siemens/ix*`.

- `src/index.ts` — the approved iX components and `provideUiKit()`, re-exported to the app through `apps/hmi/src/app/ui/index.ts`.
- `src/ui-kit.provider.ts` — registers the icons in use.
- `src/ui-kit.style.css` — iX styles, the light `community` theme, `--hmi-*` tokens mapped to iX tokens (ADR-0007). Listed in the app's `styles`.

Tags: `type:ui-kit`. The app imports it as `@scadalab/ui-kit` only from `apps/hmi/src/app/ui/index.ts`.
