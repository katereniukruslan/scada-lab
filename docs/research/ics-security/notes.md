# ics-security

Status: Collecting · Date: 2026-12-12

A topic outside the first round of `05-research-collection.md`: it came out of the network isolation discussion (ADR-0005). Needed for stage 3 (roles, IEC 104 commands) and for discussing security.

## 1. What it is and why

Industrial protocols (Modbus, IEC 104) cannot authenticate the peer, so they are protected by architecture: network segmentation, access control to the HMI and logging. The main incident analysed is the attack on Ukrainian distribution grids on 23.12.2015: the lights went out not because of "a virus" but through the regular HMI under stolen credentials. For the project this supports two principles already adopted: commands are authorised only on the server, and loss of data and connection is shown honestly.

## 2. Key concepts

| Term | In code | Definition | Added to the ubiquitous language? |
| --- | --- | --- | --- |
| Purdue model | — | Reference split of an industrial network into levels 0–5 (+3.5 DMZ); connections only between adjacent levels | No: an architectural concept, not a domain one |
| Zones and conduits | — | IEC 62443: groups of assets with one trust level (zones) and the defined paths between them (conduits) | No |
| Industrial DMZ | — | Level 3.5: external connections terminate here, plant data is pushed outwards | No |
| Area of responsibility | `AreaOfResponsibility` | The part of the plant an operator is allowed to control (AoR) | Yes |

### Purdue model (briefly)

Retold from memory of standard descriptions. Check against the primary source (PERA / ISA-95, IEC 62443) before quoting.

| Level | What is there | In our project |
| --- | --- | --- |
| 0 | Physical process: sensors, actuators, breakers | Physics model in the simulator |
| 1 | Basic control: PLC, RTU, turbine controller, IED | The simulator's Modbus server |
| 2 | Supervisory control: SCADA, HMI | SCADA server |
| 3 | Site operations: historian, reports | Historian (stage 5) |
| 3.5 | Industrial DMZ | None — see "Model simplifications" in the concept |
| 4–5 | Enterprise network, internet | Browser |

Criticism: the model predates IIoT (sensor → cloud over MQTT breaks the levels), so designs use IEC 62443 zones and conduits, and Purdue remains a shared vocabulary.

### Attack of 23.12.2015 — checked against the SANS/E-ISAC report (DUC 5)

Quotes checked against the text version of the report on 2026-12-12.

- Three oblenergos; about 225,000 customers without power for several hours (figure from the DHS report; the first estimate was ~80,000); at least 27 substations, more by the authors' estimate.
- **Stage 1 (IT):** phishing, Office documents with BlackEnergy 3, the user enabled macros. "There was no observed exploit code in this incident". Access was apparently gained more than six months before the attack ("appear to have gained access more than six months prior").
- Movement into the ICS network through a VPN from the corporate network; the absence of 2FA is the authors' conclusion, not a fact ("appear to lack two-factor authentication").
- **Stage 2 (ICS):** "the adversaries used the HMIs in the SCADA environment to open the breakers" — with the regular remote administration tools on operator workstations.
- Hindering recovery: malicious firmware in serial-to-Ethernet gateways (remote control of substations lost), KillDisk (an amplifier, not the cause: "The actual cause of the outage was the manipulation of the ICS itself"), reconfigured UPSs, a telephone DoS on the call centre.
- "Nothing about the attack in Ukraine was inherently specific to Ukrainian infrastructure".
- Recommendations: segmentation, logging, backups of installation media, restricted remote access and 2FA, DMZ and firewalls, network monitoring, limiting operators to their area of responsibility (AoR), "cyber conservative operations", falling back to manual operation.
- Application whitelisting, according to the authors, "would not have deterred or prevented the second stage ICS attacks": the second stage used legitimate tools. The defence has to cover abuse of legitimate access, not only malware.

## 3. How it appears in our project

| Takeaway | What we do | Stage |
| --- | --- | --- |
| An operator who lost telemetry must not see old values as current | Quality `Bad`, the last value marked "unreliable" (ADR-0002) | 0 |
| Segmentation | Network `field` (internal), the SCADA is the only bridge (ADR-0005) | 0 |
| The HMI is an attack surface | Commands only through the server with roles and interlocks; the command log holds the user, session and client address | 3 |
| Limiting to the area of responsibility | `AreaOfResponsibility` on a role or user; a command outside the area is rejected by the server | 3 |
| Loss of the control channel ≠ loss of telemetry | A separate "telecontrol unavailable" flag on the device, not only value quality; show where a field crew is needed | 2–3 (open question below) |
| Training incident | Scenario LAB-05: a gateway stops responding → part of the diagram goes `Bad` → a breaker is opened by a command from an unusual workstation → analysis from the log, conservative operation | 4 |

Simplification: web access without an industrial DMZ — recorded in the concept's "Model simplifications" section.

## 3a. Web HMI: the browser layer

Added 2026-12-15. The layers above protect the network, identity, authorisation and the audit trail; this one is the browser, where the operator's session lives. The rule for all of them: the interface hides a button, the server decides — any request the browser can send, an attacker can send too.

| Threat | Defence | Why it matters for an HMI | Stage |
| --- | --- | --- | --- |
| XSS: foreign script acts as the operator | Angular escapes template bindings; never `innerHTML` with data, never `bypassSecurityTrust*`; a strict CSP (`script-src 'self'`, no inline scripts) and Trusted Types | Tag names, alarm texts, operator comments come from the server: never rendered as HTML | CSP at week 4; the rest now |
| Clickjacking: the HMI in an invisible frame, the operator clicks "the wrong button" | `Content-Security-Policy: frame-ancestors 'none'` | A direct path to "open breaker" by someone else's hands | Week 4 (nginx) |
| CSRF: a foreign page sends a request with the operator's cookie | `SameSite` cookie + antiforgery token (ADR-0010); Angular `HttpClient` sends `X-XSRF-TOKEN` from the `XSRF-TOKEN` cookie, ASP.NET Core antiforgery is configured to the same pair | Every command | 3 |
| Cross-site WebSocket hijacking | Check the `Origin` header on the hub: CORS does not apply to WebSockets | Protecting REST does not protect SignalR; matters once the hub carries commands | 3 |
| Third-party resources | Fonts, icons and scripts self-hosted, no CDN | Control rooms are often offline; a simpler CSP | Now (iX assets are bundled) |
| Malformed or forged data | Hub messages checked at the boundary (Zod Mini) | A broken message does not break the screen or show as truth | Done |
| Missing headers | HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` | — | Week 4 (nginx) |
| Supply chain | Dependencies with consent, `--frozen-lockfile`; `pnpm audit` and an SBOM (CycloneDX) in CI, with consent for the tool | NIS2 covers energy; IEC 62443-4-1 is secure development | CI |

**Specific to an HMI, not to the web in general:**

- **No logout in the middle of an incident.** An idle timeout that logs the operator out is itself a hazard. Usual answer: viewing stays open, a command needs re-authentication (a short elevation of rights). Decide at stage 3.
- **Shift handover** on a shared workstation: an explicit handover of who is responsible from when, or the audit trail lies.
- **Honest display is part of security.** In 2015 the operators saw the cursor open breakers by itself; that the actions were visible was what was left. Lost telemetry is never shown as current (ADR-0002).
- **Kiosk workstation:** a locked-down browser without extensions on a dedicated machine — workstation configuration, not code.

## 4. How to verify

- Stage 0: `docker compose stop simulator` → tag `Bad` within ≤ 5 s, the screen shows the last value with a mark (stage 0 criteria).
- Stage 0: no route from the web container to the simulator (`docker compose exec web nc -zv simulator 502` must fail to connect).
- Stage 3: a user's command outside their area of responsibility through the API → rejected (test).

## 5. Open questions

- [ ] Read DUC 6 (Industroyer/CrashOverride, December 2016) before stage 3: as far as I remember, it had modules for IEC 104 and other industrial protocols — check against the report.
- [ ] How to model "telecontrol unavailable": a device property in the Acquisition context or a separate channel status? Decide by ADR at stages 2–3.
- [ ] IEC 62351 (IEC 104 security): what exactly it adds and whether it is used in the Polish power sector — for stage 3.
- [ ] Check the Purdue description against the primary source.
- [ ] Angular's build option for an automatic CSP (`autoCsp`): what it covers in Angular 22 — check the Angular security guide before week 4.
- [ ] Does Siemens iX work under a CSP without `style-src 'unsafe-inline'` (web components often inject styles)? An experiment at week 4.
