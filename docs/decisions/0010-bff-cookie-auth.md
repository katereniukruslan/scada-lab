# 0010. BFF inside the SCADA server, cookie authentication

- Status: Accepted (implementation before the first command of stage 2, ADR-0044)
- Date: 2026-12-12, last changed 2026-12-28

## Context

Control commands require roles (viewer / operator / engineer) and an audit log. Tokens in localStorage are exposed to XSS.

## Decision

- The SCADA server acts as BFF for the Angular app: HttpOnly, Secure, SameSite cookies; SignalR uses the same cookie.
- UI-shaped endpoints grouped by data lifecycle (layout, live snapshot, alarms, production), not one big `GET /api/ui/dashboard`.

## Consequences

- Antiforgery protection for state-changing requests.
- Same origin in production (nginx serves the SPA and proxies `/api`, `/hubs`).
