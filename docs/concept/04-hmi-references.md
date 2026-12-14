# HMI references

Dec 11, 2026

A review of existing SCADA/HMI interfaces: which techniques we take into the project and which are not worth repeating. The list grows as new systems are reviewed.

## How to review a reference

Every screen is checked against the same questions, so that reviews of different systems can be compared.

1. **Colour.** Is the screen calm when normal, and does colour appear only on deviation (ISA-101)?
2. **Alarms.** Is an alarm visible from any screen, is there a priority, is the message clear, how does acknowledgement work?
3. **Data quality.** Does "no data" or Bad look different from a normal value; are time and source visible?
4. **Meaning of values.** Are units, normal limits and what exactly a gauge shows clear?
5. **Navigation.** How many steps from the overview to a specific piece of equipment?
6. **Device.** Which display is the screen designed for (phone, monitor, video wall), which level of the hierarchy does it cover?

## Ignition — Data Center Demo

A public Inductive Automation demo on the Perspective module, viewed on a phone on 11 December 2026 ([demo](https://demo.inductiveautomation.com/data/perspective/client/data-center-demo/)). Common to all screens: an alarm indicator in the header and a bottom menu with eight sections.

| Screen | What to take | What to avoid |
| --- | --- | --- |
| Overview | State summary by hall sections; moving from general to specific | Normal (OPTIMAL) is filled bright blue, deviation (SUB-OPTIMAL) is white: the wrong thing is highlighted |
| Floor Plan | Area status in one word; a counter of manually overridden points (Overridden Points) | Saturated colour when normal; the UPS and Cooling Capacity gauges do not match their labels, unclear whether it is used or free; no quality and time |
| EPMS Single Line | A realistic structure: grid and generators → LV switchboards → UPS → panels → PDU; zoom and pan | Unreadable on a phone; breaker position shown only by colour and text; all PDUs red at once — an alarm flood |
| BMS Heat Map | Missing data shown with hatching, not colour; a time slider to scroll through history | — |
| Alarms | State model (Active/Unacknowledged), Status/History tabs, Shelved, filters | The message "Below 0.5" without an object; no priority, all cards equally red; times out of order; source path truncated |
| Trends | Pens with separate axes, period selection, pen table (current, min, max), cursor, zoom, annotations | A noisy 8-hour series drawn without downsampling — a solid "saw" |
| Architecture | A status screen of the SCADA itself: frontend servers, primary and backup backend, edge gateways | — |
| Scenarios | A scenario as a sequence of states with a problem description; UPS load by phases A/B/C | A "!" icon next to every number — the warning stops meaning anything |

## Takeaways for the project

From the Ignition review we take six decisions into the project; we start building screens from the lowest level of the hierarchy.

1. An alarm indicator in the header on every screen and a counter of manually substituted values (add the substituted flag to the ubiquitous language).
2. A "System status" screen: simulator and adapter connections, last poll time, API and SignalR.
3. A trend component: pens, cursor, pen table, min/max downsampling or LTTB.
4. Lab-layer scenarios — a sequence of states with a description.
5. An alarm list per ISA-18.2: the full state model, priority, a message with the object and the action, sorted by time.
6. The single-line diagram is for a large monitor; on a phone only the overview and alarms. Breaker position is shown by shape, not only by colour.

| ISA-101 level | Purpose | Screen in the project | When |
| --- | --- | --- | --- |
| 1. Area overview | Is everything fine | Wind farm and substation overview | After the mimic diagram |
| 2. Unit control | Topology and control | Single-line diagram | After the skeleton |
| 3. Equipment detail | One piece of equipment | Turbine or breaker faceplate | Together with the diagram |
| 4. Diagnostics | Raw data and its quality | Tag table (Diagnostics, part of the product; ADR-0023) | Stage 0, walking skeleton |

## Candidates for review

The next systems to review with the same questions; each covers its own part of the picture.

| System | What to look at | Status |
| --- | --- | --- |
| [Ignition — Data Center Demo](https://demo.inductiveautomation.com/data/perspective/client/data-center-demo/) | Industrial-grade web HMI, all typical screens | Reviewed |
| [Rapid SCADA](https://rapidscada.net/docs/) | Table views of tags; C#/.NET source code (Apache 2.0) | Not viewed |
| [FUXA](https://github.com/frangoteam/FUXA) | Binding SVG elements to tags; Angular frontend; checking our Modbus simulator | Not viewed |
| [Ecava IGX](https://www.ecava.com/demo) | Online demo of alarms and acknowledgement | Not viewed |
| [Siemens iX](https://ix.siemens.io) | Design system for industrial interfaces, UX guidelines, Angular wrappers | Not viewed |
