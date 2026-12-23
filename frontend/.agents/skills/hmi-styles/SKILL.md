---
name: hmi-styles
description: Component CSS and HMI tokens.
---

# hmi-styles

Keep CSS beside the component. Reuse --hmi-* tokens from apps/hmi/src/styles/tokens/ and kit classes from apps/hmi/src/styles/components/. Places come from above (ADR-0037): the parent defines grid tracks, a component fills its own, with no margin on :host and nested rows through subgrid. Sizes that several levels share are tokens. Check both themes before adding a token. Reserve color for deviations and pair quality with text or shape. Check contrast and focus visibility. Run pnpm format:styles and pnpm lint:styles.
