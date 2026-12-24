# lab API changelog

Changes of the `lab` OpenAPI document (`lab/openapi/ScadaLab.Lab_lab.json`), the REST API of the Lab service (ADR-0035), development only. Versions follow ADR-0018. The version in C# is `LabEndpoints.Version`.

# [1.1.0] - 2026-12-24

- `PUT …/{id}/power` with `percent`, from 0 to 130 but not 100: the turbine makes that part of the power its wind gives, less or more; `DELETE` restores it. 400 out of range.
- A turbine has a new field `powerPercent`: `null` when it makes just the power of its wind or does not answer.

# [1.0.0] - 2026-12-23

- The simulated turbines of this machine; disconnect and connect one; hold its wind and give it back to the wind model. A command answers with the new state of the turbine; 404 for a turbine that does not run here, 502 when it does not answer.
