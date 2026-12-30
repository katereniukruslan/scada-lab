export const FARM_DIAGRAM_TEXTS = {
    diagram: 'Wind farm diagram',
    output: 'Sum of turbines',
    installed: 'installed',
    noData: 'No data',
    noTag: 'No tag',
    loading: '…',
    loadingLabel: 'loading data',
    unit: 'kW',
    reliable: (reliable: number, total: number) =>
        `${String(reliable)} of ${String(total)} turbines with reliable data`,
};
