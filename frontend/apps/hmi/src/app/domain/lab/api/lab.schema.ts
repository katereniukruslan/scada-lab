import * as z from 'zod/mini';

import type { LabTurbine } from '../model/lab-turbine';

const labTurbine = z.object({
    id: z.string(),
    reachable: z.boolean(),
    offline: z.boolean(),
    windSpeedMs: z.nullable(z.number()),
    windHeldMs: z.nullable(z.number()),
});

/** Throws on an unexpected shape: the store shows it as a failed request. */
export function parseLabTurbines(input: unknown): readonly LabTurbine[] {
    return z.array(labTurbine).parse(input);
}
