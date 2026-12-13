# 0016. Accessibility: WCAG 2.2 AA with HMI-specific rules

- Status: Accepted
- Date: 2026-12-13

## Context

The client is an operator HMI plus engineering and lab screens (ADR-0014). Accessibility matters here for more than compliance:

- many requirements overlap with operator safety and ISA-101: state must not be shown by colour alone, alarms must not overload attention;
- operators work with keyboards and touch panels, often for long shifts;
- industrial employers list WCAG in job requirements; an HMI that handles it shows engineering maturity.

WCAG 2.2 (W3C, 2023) is current; level AA is the common target and the level the EU standard EN 301 549 refers to. Whether the European Accessibility Act applies to industrial B2B software like SCADA is not verified; we do not rely on it either way.

Some WCAG criteria clash with HMI reality: a single-line diagram cannot reflow to 320 px, and a live value changing every second must not be announced every second.

## Options considered

1. **No explicit target** — accessibility "when there is time"; in practice it never comes, and colour-only state slips in.
2. **WCAG 2.2 AA everywhere, no exceptions** — impossible for the mimic diagram and harmful for live telemetry announcements.
3. **WCAG 2.2 AA with documented HMI rules and exceptions** — the standard as the baseline, the HMI-specific decisions written down.

## Decision

Option 3.

1. **Target: WCAG 2.2 level AA** for every screen.
2. **Colour is never the only signal** (1.4.1): data quality by pattern and text (dashed, "?"), breaker position by shape (filled / empty), alarm priority by text or icon as well as colour.
3. **Contrast** (1.4.3, 1.4.11): text 4.5:1, interface components and meaningful graphics 3:1. Checked for every `--hmi-*` token when it is created; the calm grey ISA-101 palette must still pass.
4. **Blinking alarms at most 3 flashes per second** (2.3.1) and no blinking under `prefers-reduced-motion`; an unacknowledged alarm stays distinguishable without motion.
5. **Live regions announce changes of state, not values** (4.1.3): connection lost / restored, quality change, new alarm. A telemetry value updating every second is never in an `aria-live` region.
6. **Everything by keyboard** (2.1, 2.4.3, 2.4.7): table navigation, selecting equipment on the mimic, acknowledging alarms, select → confirm → execute. Command dialogs trap focus, Escape cancels, focus returns to the trigger (Angular CDK).
7. **Mimic symbols have a text alternative** (1.1.1): each symbol exposes a name and state ("Q1, circuit breaker, closed, data reliable"), built by the same pure state function that draws it.
8. **Touch targets at least 24 × 24 px** (2.5.8) for controls.
9. **Exception — reflow** (1.4.10): the single-line diagram and trend charts need a two-dimensional layout, which WCAG exempts. All other screens reflow.

### Verification

| Level | Tool | From |
| --- | --- | --- |
| Templates | angular-eslint accessibility rules (`valid-aria`, `button-has-type`, `elements-content`, `mouse-events-have-key-events`, …) | Stage 0, week 3 |
| Components | Harness tests assert the accessible state (text, ARIA attributes), not only CSS classes | Stage 0, week 3 |
| Pages | Automated page scan with axe-core (new dependency — license and package approved at that step) | Stage 0 week 4 or stage 1 |
| Manual | Keyboard-only pass, VoiceOver (macOS), contrast check | End of every screen |

## Consequences

- State is readable by colour-blind operators, screen-reader users and anyone at a glance on a grey screen.
- Live data needs care: announcing values would make the screen reader unusable, so state changes are modelled explicitly (they are already: quality and connection are separate signals).
- Each new token and each new symbol carries a contrast and text-alternative check; this is part of "done" for a screen.
- Automated checks find only part of the problems; the manual keyboard and VoiceOver pass stays required.
- To verify: whether the European Accessibility Act applies to industrial B2B software (`docs/open-questions.md`).
