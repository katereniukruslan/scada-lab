---
name: hmi-styles
description: Component CSS, shared kit classes, tokens, themes and stable layout. Use before changing a .css file or adding a class to a template.
---

# HMI styles

| Need | Use | Not |
| --- | --- | --- |
| A colour, space, font, radius, border | A token `--hmi-*` from `styles/tokens/` | A number or a colour in a component |
| A card, a frame of a table, a table, a button, a field | `hmi-card`, `hmi-table-frame`, `hmi-table`, `hmi-button`, `hmi-field` | The same border and background again |
| The class on a component itself | `host: { class: 'hmi-card' }` | A `<div>` around its content |
| Old data | `hmi-stale` | A colour of your own |
| Room between parts | `gap` or a grid of the parent | `margin` on `:host` |

- **A look that a second component needs** becomes a class: one file per widget in `styles/components/`, and an example in the Gallery.
- **The kit is in cascade layers, the CSS of a component is not:** a component always wins, without `!important`.
- **The parent gives the places, the child fills its own** (ADR-0037): the parent sets the tracks, nested rows come through `subgrid`.
- **Colour is for deviations;** quality has a text or a shape too.
- **A new token:** check both themes, the contrast (4.5:1 for text, 3:1 for borders and marks) and every density.

Then `pnpm format:styles` and `pnpm lint:styles`. Tests do not see pixels: look at the screen.
