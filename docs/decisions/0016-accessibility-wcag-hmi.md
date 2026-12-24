# 0016. Accessibility: WCAG 2.2 AA with HMI-specific rules

- Status: Accepted
- Date: 2026-12-13

## Context

Many WCAG requirements are also operator safety and ISA-101: state not by colour alone, attention not overloaded, work by keyboard. Some clash with an HMI: a single-line diagram cannot reflow to 320 px, and a value that changes every second must not be announced every second.

## Decision

WCAG 2.2 level AA on every screen, with these rules:

1. **Colour is never the only signal** (1.4.1): quality also by pattern and text, a breaker's position by shape, alarm priority by text or icon.
2. **Contrast** (1.4.3, 1.4.11): text 4.5:1, components and meaningful graphics 3:1, checked for every `--hmi-*` token when it is created.
3. **Blinking at most 3 times a second** (2.3.1), none under `prefers-reduced-motion`.
4. **Live regions announce changes of state, not values** (4.1.3): link lost, quality changed, new alarm.
5. **Everything by keyboard** (2.1, 2.4.3, 2.4.7). A command dialog traps focus, Escape cancels, focus returns.
6. **Symbols have a name and a state in words** (1.1.1), from the same function that draws them.
7. **Targets at least 24 × 24 px** (2.5.8).
8. **Exception, reflow** (1.4.10): diagrams and trends need two dimensions, which WCAG exempts.

Checked by: the angular-eslint accessibility rules; component tests that assert the accessible state, not only a class; a manual pass per screen with keyboard, VoiceOver and contrast. A page scan with axe-core is a later step.

## Consequences

- Automatic checks find only a part, so the manual pass belongs to "done" for a screen.
- Not verified: whether the European Accessibility Act applies to industrial B2B software. We do not rely on it either way.
