# hmi-isa101

Status: Collecting · Date: 2026-12-21 (NUREG-0700 read the same day)

## 1. What it is and why

How an operator screen should look so that a person notices an abnormal situation fast and does not tire in a normal one. The industrial rules (ISA-101, NUREG-0700, High Performance HMI) decide what gets colour and attention; the general UI rules (WCAG, ISO 9241-125, design-system practice) decide sizes, contrast and spacing. Our design system (ADR-0022, the egui experiment, future ADR-0033) has to follow both, and today it follows egui and WCAG only.

## 2. Key concepts

Marked **to verify** where only secondary sources or memory say so.

| Term | In code | Definition | Added to the ubiquitous language? |
| --- | --- | --- | --- |
| High-performance HMI | — | A display philosophy: calm, mostly grey screens; colour and salience only for what needs action. **To verify** against ISA-101 or the Handbook | No |
| Display hierarchy (levels 1–4) | route categories, later | Overview → unit → detail → diagnostic. Secondary sources only — **to verify** against ISA-101 | No |
| HMI style guide | `docs/decisions/0033-angular-aria-own-egui-style-kit.md` (planned) | The site's own rule book for colours, symbols, layout. ISA-101 is said to require one — **to verify** | No |
| Redundant coding | `hmi-value-display`, `hmi-message-text` | A state is shown by colour **and** another cue (text, shape) [NUREG-0700 1.3.8-10], WCAG 1.4.1 | No |
| Alarm colour exclusivity | `--hmi-color-alarm-*` | One colour, one category of data [NUREG-0700 1.3.8-9]; secondary sources attribute the alarm-specific rule to ISA-18.2 / ISA-101 — **to verify** there | No |
| Display density | `data-hmi-density` | How much information per area. ISO 9241-125 5.1.4 covers it (text not read) | No |
| Spacing scale | `--hmi-space-*` | A fixed list of distances (2, 4, 8, 12, 16, 24, 32, 48 px); every padding and gap takes a step from it | No (UI term) |
| Proximity | — | Close items read as one group, distance separates groups [NNG-PROX] | No (UI term) |

## 3. How it appears in our project

### What NUREG-0700 Rev. 3 says (read 2026-12-21)

Guidelines quoted by number; "should" is the document's own word. Written for nuclear control rooms; we apply it as the best free guidance, not as a rule binding on wind farms.

| Topic | Guideline | What it says | For us |
| --- | --- | --- | --- |
| Colour, general | 1.3.8-1 | Colour "employed conservatively and consistently"; casual use makes displays "busy" and weakens real codes | Supports calm screens; matches ISA-101 summaries |
| One colour, one meaning | 1.3.8-9 | "each color should represent only one category of displayed data" | Alarm colours only for alarms |
| Redundant coding | 1.3.8-10 | "Color coding should be redundant with some other display feature"; usable on a monochrome display | Already in `hmi-value-display` (text) — keep for every state |
| Red with green | 1.3.8-12 | "Whenever possible, red and green colors should not be used in combination" | Our normal green next to critical red: **conflict** |
| Colour meanings | Table 1.3 | Green: safe, normal state, attention-getting value "Poor"; red: danger, alarm, "Good"; yellow: caution, abnormal | Green for normal is a convention, not wrong, but adds colour where nothing needs attention |
| Distinct colours | 1.3.8-7 | Colours in a set at least ΔE 40 apart (CIE L*u*v*); evaluate under real ambient light | A check for our palette (not done) |
| Highlighting | 1.3.10-2 | Limit highlighting to about 10 % of displayed information in nominal conditions | Calm when normal, now with a number |
| Flashing | 1.3.10-9, -10, -11; 4.2.6.2-3 | Flash only for urgent need; flash a marker next to text, not the text; small area; **3 to 5 flashes per second** | Against ADR-0016 (≤ 3 Hz). WCAG 2.3.1 itself allows more than 3 flashes per second when the flashing area is below the general flash threshold (a small marker is) — to verify in the WCAG text; decide |
| Alarm states | 4.2.3-1, -2, -4, -5 | Unacknowledged, acknowledged, cleared look different; unacknowledged visual (flashing) and audible; the message text itself does not flash | Design input for `hmi-alarms` |
| Alarm coding | 4.2.6.1-3, 4.2.6.2-2 | One coding technique, one dimension; redundant codes (colour and location) for alarms needing rapid action | |
| Character height | 1.3.1-4 | 16 to 24 minutes of arc, 20–22 preferred | Depends on viewing distance: about 4.7 mm at 1 m for 16′ (our arithmetic, to check per workstation) |
| Density | 1.5-8 | Packing density ≤ 50 %, text displays ≤ 25 %; unused area "distributed to separate logical groups" | The basis for spacing between groups |
| Grouping | 1.1-25, 1.5-12 | Group related information by a principle obvious to the user (task, system, function, sequence) | Overview tiles, faceplates |
| Separation in text units | 1.2.2-6, 1.2.3-6, -7, -17, 1.3.3-6 | Columns ≥ 2 character widths apart; label to field ≥ 1 character; between field columns ≥ 3; between groups of fields ≥ 5; labels ≥ 2 apart | At 13 px (character about 7 px): 7, 14, 21, 35 px — our 4/8/12/24/32 steps fit |
| Title | 1.5-3 | At least one blank line between title and body | Screen title, modal heading |
| Pointing area | 2.2.2.5-10 | Selectable area at least the label plus half a character around it | Weaker than WCAG 2.5.8 (24 px); we follow WCAG |
| Invalid data | 14.3-3, -4, -5 | Indicate invalid and unvalidated data; show status with a quality indicator (valid, invalid, unvalidated, estimate) | Matches ADR-0002 Good / Uncertain / Bad and `hmi-value-display` |

### Colour and states (for ADR-0033, after verification)

- Our light theme follows tokens.rs: grey surfaces, colour for status. **Conflict to check:** `status-normal` is green and "Connected" is green; high-performance practice keeps normal grey.
- No alarm presentation yet (priority by shape + colour + text, unacknowledged / acknowledged / return-to-normal / shelved). → topic `hmi-alarms`.
- Dark theme is egui's near-black; control-room guidance on dark backgrounds is **to verify**.

### Spacing system

What the sources agree on, and what is our own decision:

1. **One scale.** Carbon, Atlassian and Fluent all use a 4 px based scale with a few 2/6 px steps and forbid ad-hoc values [CARBON-SP, ATL-SP, FLUENT-LAYOUT]. Ours, `--hmi-space-*`, already is 2, 4, 8, 12, 16, 24, 32, 48. egui adds 6 (window margin, separator), as Atlassian and Fluent do.
2. **Small inside, larger outside.** Small steps (2–8) inside inputs, table cells, between repeated items; medium (12–24) as container padding of larger components; large (32+) between page sections [CARBON-SP, ATL-SP]. None of them states "inner ≤ outer" as a rule; it follows from proximity [NNG-PROX]: if the padding inside a card is larger than the gap between cards, the cards' contents stop reading as groups. **Our rule (decision, not a source):** padding inside a container ≥ gap between its children, and gap between containers ≥ padding inside them.
3. **egui is tighter than all of them.** egui's window and menu margin 6 px and button padding 8 × 2 are tuned for a mouse on a developer tool. This is why text sits close to the edge in our window, modal and menu. The design systems put padding of larger components and containers at 12–24 px.

Proposed levels (decision for ADR-0033, values per density compact / standard / comfortable):

| Level | Tokens | Now | Proposal | Basis |
| --- | --- | --- | --- | --- |
| Inside a control | `--hmi-button-padding`, text edit, cell | 4 × 12, cells 4 × 8 | keep | small range [CARBON-SP] |
| Between items in a group | `--hmi-item-spacing` | 8 | 4 / 8 / 12 — **applied** | proximity |
| Small container (menu, tooltip, combo list, group) | `--hmi-popup-padding` (was `--hmi-window-margin`) | 6 | 6 / 8 / 12 — **applied** | egui 6; small range |
| Card, group | `--hmi-card-padding`, `--hmi-card-gap` | 8 / 16 / 24, gap 4 / 12 / 16 | keep | medium range |
| Window, modal | new `--hmi-dialog-padding` | 6 (egui) | 12 / 16 / 24 — **applied 2026-12-21** | medium range; modal text away from the edge |
| Between cards and panels | `--hmi-grid-gap` | 8 / 16 / 24 | keep | |
| Between page sections, page edge | `--hmi-page-*` | 16 / 24 / 32 | keep | large range |

Already ruled: targets ≥ 24 px (WCAG 2.5.8, applied 2026-12-21 after Lighthouse); text and control contrast computed (ADR-0016).

### What we simplify

- No ISA-101 or ISA-18.2 text: paid standards. We use NUREG-0700 (free) as the primary source for industrial rules and mark everything else "to verify".

## 4. How to verify

- Spacing: Gallery in each density, DevTools box model on button, text edit, card, menu, modal; no element has text closer than its level's padding; `pnpm lint:styles` with a future guard against raw px outside tokens.
- Accessibility checklist (proposed for `docs/lab/`): axe DevTools, keyboard only, VoiceOver, vision deficiency emulation, forced colors, zoom 200/400 %, reduced motion.
- Industrial rules: read NUREG-0700 sections on information display, alarms and soft controls; record guideline numbers here.

## 5. Open questions

- [x] Read NUREG-0700 Rev. 3 sections on colour, density, character height, pointing area, alarm coding and flashing, invalid data (2026-12-21). Rev. 4: check differences before citing.
- [ ] Flash rate: NUREG-0700 4.2.6.2-3 asks 3–5 per second, ADR-0016 allows at most 3 Hz. Options: 3 Hz on a small marker next to the text (meets both at the boundary), or amend ADR-0016 for small-area alarm markers if WCAG 2.3.1's threshold allows it. Decide in `hmi-alarms`.
- [ ] Check our palette for ΔE ≥ 40 between status colours [NUREG-0700 1.3.8-7].
- [ ] ISA-101 preview: read it yourself (the agent may not), confirm display levels, style guide, grey background.
- [ ] Green for normal: NUREG-0700 lists green as "normal state" with poor attention value (Table 1.3) and asks to avoid red with green (1.3.8-12). Keep green only as text status or move to grey? IEC 60073 not read.
- [ ] Dark theme for control rooms: what do the guidelines say?
- [ ] Number format for Poland: decimal comma or point, UTC or local time on screen.
- [ ] Is a 6 px egui margin acceptable for menus and tooltips, or do all containers move to the medium range?
