# 0044. RBAC: endpoints ask for a permission, the server decides

- Status: Accepted
- Date: 2026-12-28, last changed 2026-12-29

## Context

Anyone who reaches the SCADA can acknowledge an alarm, and the log cannot say who did (ADR-0043). Stage 2 adds control commands (NFR-05). ADR-0010 chose the SCADA server as BFF with a cookie. Left: what is checked, where users and sessions live, and when. [NIST SP 800-82r3](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-82r3.pdf) is the source for operators' sessions.

## Decision

A module `ScadaLab.Access` (ADR-0013), **before the first control command.** The rule is least privilege: nobody has a right that was not given on purpose.

| Permission | Viewer | Operator | Engineer |
| --- | --- | --- | --- |
| `plant.read` | yes | yes | yes |
| `alarms.acknowledge` | no | yes | no |
| `equipment.control` (stage 2) | no | yes | no |
| `configuration.edit` (later) | no | no | yes |

- **An endpoint asks for a permission, never for a role.** The table is in the code of Access. Roles do not inherit; a user may have several, a new user has none.
- **Closed by default:** 401 without a session, except login and `/health`; 403 and an audit line without the permission. An endpoint that names no permission is closed to everybody, except the user's own session.
- **Users, sessions and the audit log are in `access.db`,** readable only by the server's account, managed from the terminal until a screen needs them. Users are disabled, not deleted.
- **The cookie holds only a random key of the session,** the file only its hash. Logout and a withdrawn role work at once; open hubs are closed.
- **An operator is never thrown out:** no idle timeout, and a session survives a restart (AC-7, AC-11).
- **A workstation has an account of its own,** a viewer. An operator logs in over it, the next one over the previous; after a logout the screen goes on showing the plant.
- **Failed logins slow down, never lock;** they are in the audit log and raise an alarm (AC-7).
- **No password before a command:** a delay at a console in a critical event is a safety issue (6.2.1). Confirmation, select before operate and the audit log remain.
- **The browser stores nothing about the user:** `GET /api/v1/session` gives the name and permissions, only to decide what to show. It is asked again every 30 s (our choice), so a user disabled elsewhere is noticed, and at once when any request gets 401; tabs of one browser tell each other at once. 503 means "not known", and nobody is thrown out.
- **No links between the files of modules.** An acknowledgement keeps a copy of the user's id and name, taken from the session.

## Rejected

- **A separate BFF process:** one more failure between the operator and the data.
- **ASP.NET Core Identity, Keycloak:** far more than three roles need. OIDC can replace the login later; permissions stay.
- **Everything in the cookie:** a stolen copy works until it expires.
- **Sessions in memory:** a restart would log everybody out, perhaps during an incident.

## Consequences

- It assumes a guarded control room: whoever stands at an unattended console acts as the operator who left it. Remote access needs stricter rules.
- State-changing requests need antiforgery protection (ADR-0010). Scripts and scenarios must log in. The Lab service stays outside (ADR-0035).
- The first control command does not ship without a decision on `AreaOfResponsibility`: which devices a user may control; no area means none.
- Questions 10–12 for a practitioner: an engineer's rights, the shift change, a password before a command.
- It holds when a test finds no endpoint without a permission, and a viewer's acknowledgement gets 403 and an audit line.
