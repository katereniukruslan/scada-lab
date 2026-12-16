---
name: hmi-unit-tests
description: Vitest unit tests, component harnesses and test doubles.
---

# hmi-unit-tests

- Test behavior that can regress, such as data quality, missing readings, event ordering and recovery. Skip trivial construction and pass-through adapters.
- Keep *.spec.ts beside the source. Use typed fakes without assertions, firstValueFrom for observable results and a neighboring *.harness.ts for component tests.
- Run pnpm test. Investigate Angular runtime diagnostics reported by apps/hmi/src/test-setup.ts.
