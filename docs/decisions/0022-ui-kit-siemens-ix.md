# 0022. UI kit: Siemens iX behind `libs/ui-kit`, narrow wrappers when a feature needs one

- Status: Superseded by [ADR-0033](0033-angular-aria-own-egui-style-kit.md)
- Date: 2026-12-14

Siemens iX as the UI kit behind `libs/ui-kit`. Replaced because the look had to be mapped onto another design system and the kit took about half of the initial bundle: measured on the same app, raw / compressed, iX 952 / 165 kB, Siemens Element 931 / 158 kB, Angular Material 388 / 98 kB.

The full text, with options, measurements and deviations, is in git: `git show 6172ba6:docs/decisions/0022-ui-kit-siemens-ix.md`.
