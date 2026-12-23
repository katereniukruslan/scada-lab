# lab API changelog

Changes of the `lab` OpenAPI document (`lab/openapi/ScadaLab.Lab_lab.json`), the REST API of the Lab service (ADR-0035), development only. Versions follow ADR-0018. The version in C# is `LabEndpoints.Version`.

# [1.0.0] - 2026-12-23

- The simulated turbines of this machine; disconnect and connect one; hold its wind and give it back to the wind model. A command answers with the new state of the turbine; 404 for a turbine that does not run here, 502 when it does not answer.
