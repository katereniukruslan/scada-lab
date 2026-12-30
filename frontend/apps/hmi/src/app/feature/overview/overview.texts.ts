import type { LoadState } from '../../core/loadable';

export const OVERVIEW_TEXTS = {
    loadingStructure: 'Loading the plant structure…',
    noFeeders: 'The plant structure has no feeders.',
    feeder: (id: string) => `Feeder ${id}`,
    wind: 'Wind',
    missingPower: {
        loading: '…',
        error: 'No data',
        result: 'No active power tag',
        stale: 'No active power tag',
    } satisfies Record<LoadState, string>,
    missingWind: { loading: '…', error: 'No data', result: 'no tag', stale: 'no tag' } satisfies Record<
        LoadState,
        string
    >,
};
