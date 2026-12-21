# HMI on mobile devices: is a phone or tablet variant needed

Status: Collecting · Date: 2026-12-21

## 1. What it is and why

A mobile variant is the same HMI reached from a phone or a tablet: smaller screen, touch instead of a mouse, often outside the control room. The question is not only "does the layout fit" but **who uses it, where, and what they may do from there**: a tablet next to the operator's desk, a technician's tablet at a turbine, an on-call engineer's phone at home are three different products with three different security answers.

Web analogy: responsive design is the easy part (media queries, a drawer instead of a side menu). The hard part is the same as for any admin panel opened from the internet: authentication, what a remote session may change, and who answers if it goes wrong.

## 2. Key concepts

| Term | In code | Definition | Added to the ubiquitous language? |
| --- | --- | --- | --- |
| Remote access | — | A session to the control system from outside its network zone (home, office, a vendor). Goes through a managed gateway, never straight to an HMI or PLC [CISA-OT] (summary, to read) | No |
| View-only client | — | A session that shows data and cannot send commands. The usual answer for remote and mobile monitoring (to verify: a primary source that states it) | No |
| Hand-held device | — | A display used in the hand; NUREG-0700 11.3.3 treats it apart from workstation screens | No |
| Touch zone | `--hmi-control-min-height` | The area that reacts to a finger: ≥ 10 mm, 3–6 mm apart [NUREG-0700 11.3.2.3.6-2] | No |
| Coarse pointer | `@media (pointer: coarse)` | The browser's signal that the main input is a finger, not a mouse | No |
| Fleet monitoring app | — | An OEM or owner app that shows production and status of many sites from outside the plant network [SGRE-DIAG] | No |

## 3. How it appears in our project

### What the sources say

**Design (NUREG-0700, primary, read):**

- **Adapt, do not copy.** "When converting a display image from the traditional workstation sizes to a hand-held device, the new design should adapt, and not necessarily simply copy, the design used on the traditional system" [NUREG-0700 11.3.3-2]. Fonts and text organisation are changed for the small screen (11.3.3-5).
- **Important information in less than three actions** (scrolling and tapping count) [NUREG-0700 11.3.3-3].
- **Touch is for occasional selection, not for data entry.** Touch screens suit "the occasional selection of objects", "discrete-function controls"; not long data entry or frequent switching between touch and keyboard [NUREG-0700 11.3.2.3.6-1, Table 11.7]. Disadvantages listed: arm fatigue, a finger hides the target, no tactile feedback, gloves may not work.
- **Touch zone size:** 10–40 mm square, 3–6 mm apart; above about 22 mm no gain [NUREG-0700 11.3.2.3.6-2]. Force sensitivity should allow gloved operation in an emergency (11.3.2.3.6-3).

**Security (titles confirmed, text not read):** IEC 62443-3-3 has separate requirements for exactly this case: SR 1.13 "Access via untrusted networks", SR 2.2 "Wireless use control", SR 2.3 "Use control for portable and mobile devices" [IEC-62443-3-3]. CISA guidance (seen through summaries) asks to remove remote access that is not needed, route the rest through a managed gateway with MFA, and not expose an HMI to the internet [CISA-OT, CISA-HMI]. NIS2 Article 21 lists multi-factor authentication among the risk-management measures (from memory, to verify in the text of Directive (EU) 2022/2555).

**Practice (vendor material, not verified):**

- SCADA platforms sell it: Ignition Perspective is one web project for desktop, tablet and phone, with responsive containers and mobile apps [IGN-PERSP]. For WinCC Unified a browser client exists; an official statement that its screens adapt to phones was not found [WINCC-U].
- Wind OEMs keep mobile **outside** the plant HMI: Siemens Gamesa's Wind Diagnostics shows fleet production and status through the customer portal [SGRE-DIAG]; Vestas' technicians get work orders, parts and tools on mobile devices from an SAP-based system [VESTAS-FS]. What a technician uses at the turbine itself (a service laptop on the controller, an OEM tool) was not found — to ask a practitioner (`docs/questions-for-expert.md`).

### What it means for us

**Decided 2026-12-21 (developer): no mobile variant for now.** Revisit with authentication or when a practitioner names a use case (question 8 in `docs/questions-for-expert.md`). The table below stays as the reasoning.


| Use case | Needed? | Why |
| --- | --- | --- |
| Tablet in the control room, same network | cheap, worth keeping possible | same app, same security; only the layout must not break |
| On-call engineer's phone, from outside | later, view-only | needs authentication, a gateway, MFA (IEC 62443 SR 1.13, NIS2); none of it exists in stage 0 |
| Technician's tablet at a turbine | not our product | OEM service tools and work-order systems cover it [SGRE-DIAG, VESTAS-FS]; our Lab may show it later |
| Commands from a phone | no | commands come with stage 2, from the control room, with roles and interlocks (architecture rule 8); remote command is a separate security decision |

**For the layout today, almost nothing to build, a few rules to keep:**

- The kit already has the touch profile: `comfortable` density gives 44 px controls (≈ 11.6 mm at the nominal 96 px per inch, above the 10 mm of NUREG; the physical size depends on the device, to verify on one).
- Screens should not scroll sideways at a tablet width; the shell's side menu would collapse into a drawer on a narrow screen. That is a few media queries, no new library.
- Not decided: whether a coarse pointer picks `comfortable` automatically, or the site sets it in `provideDisplay` (today: the site, CR-008).

## 4. How to verify

- Chrome DevTools device mode (iPad, a phone width) on `pnpm serve:dist`: no horizontal scroll on Overview and Tags; menu reachable.
- A real tablet on the same network as the Mac: measure a control with a ruler in `comfortable` (expected ≥ 10 mm).
- Lighthouse in mobile mode: target size and tap targets audits.

## 5. Open questions

- [ ] Who would use a mobile HMI in a real Polish wind farm, and from where: ask a practitioner (`docs/questions-for-expert.md`).
- [ ] Read IEC 62443-3-3 SR 1.13, 2.2, 2.3 (paid; the preview may show the text).
- [ ] Read the CISA fact sheets [CISA-HMI, CISA-OT] themselves, not the summaries.
- [ ] NIS2 Article 21: confirm the MFA measure in the text of Directive (EU) 2022/2555.
- [ ] ISA-101: does it address mobile displays? The developer reads the preview (the agent does not process it).
- [ ] Coarse pointer → `comfortable` automatically, or a site setting only?
