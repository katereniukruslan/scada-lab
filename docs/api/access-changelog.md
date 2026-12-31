# access API changelog

Changes of the `access` OpenAPI document (`scada/openapi/ScadaLab.Scada_access.json`), the REST API of the Access module (ADR-0044). Versions follow ADR-0018. The version in C# is `AccessApi.Version`.

# [2.0.0] - 2026-12-31

- `permissions` in the answer of `/api/v1/session` is a list of `Permission`, an enum of the known names, and no longer of any string. The JSON is the same. A new permission is a new enum value, so a major version (ADR-0018).

# [1.2.0] - 2026-12-29

- `GET /api/v1/session`: 503 when the sessions cannot be read. Before it was 401, as if nobody were logged in.

# [1.1.0] - 2026-12-29

- `POST /api/v1/session`: 409 when there are no users yet, so that nobody looks for a wrong password.
- Every other endpoint and hub of the SCADA now answers 401 without a session and 403 without the permission: `plant.read` to look, `alarms.acknowledge` to acknowledge. The hubs close when the session ends.

# [1.0.0] - 2026-12-29

- `POST /api/v1/session` with `login` and `password`: 200 with the name and permissions, and the session in a cookie scripts cannot read. 401: wrong, without saying what. 503: the file cannot be used.
- `GET /api/v1/session`: the same answer for the present user, 401 when nobody is logged in.
- `DELETE /api/v1/session`: logs out, 204 also when nobody was logged in.
