import type { QualityReason } from '../../domain/telemetry';

export const FARM_DIAGRAM_TEXTS = {
    diagram: 'Wind farm diagram',
    output: 'Sum of turbines',
    installed: 'installed',
    noData: 'No data',
    noTag: 'No tag',
    /** The first values are on their way; not the same as "No data". */
    waiting: '…',
    waitingLabel: 'waiting for data',
    unit: 'kW',
    reliable: (reliable: number, total: number) =>
        `${String(reliable)} of ${String(total)} turbines with reliable data`,
};

/** Short words that fit beside a symbol; the accessible name carries the full sentence. */
export const SHORT_REASONS: Record<QualityReason, string> = {
    None: '',
    NoDataYet: 'Not polled yet',
    CommFailure: 'No answer',
    ConfigError: 'Config error',
    InvalidValue: 'Invalid value',
    DeviceStale: 'Frozen',
    InternalError: 'SCADA error',
    DeviceUnreachable: 'No connection',
    SourceError: 'Source error',
};
