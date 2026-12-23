import type { QualityReason } from '../../domain/telemetry';

export const TELEMETRY_TEXTS: Readonly<{
    connecting: string;
    stale: string;
    sourceSilent: (source: string, turbines: number) => string;
}> = {
    connecting: 'Connecting to the SCADA server…',
    stale: 'Not live. Showing the last received values.',
    sourceSilent: (source, turbines) => `${source}: no answer. ${String(turbines)} turbines affected.`,
};

export const REASON_TEXTS: Record<QualityReason, string> = {
    None: '',
    NoDataYet: 'Not polled yet',
    CommFailure: 'No answer from the data source',
    ConfigError: 'Configuration error: the data source rejects the request',
    InvalidValue: 'The device sent an invalid number',
    DeviceStale: 'Device heartbeat frozen',
    InternalError: 'SCADA server error: see the server log',
    DeviceUnreachable: 'The gateway has no communication with the device',
    SourceError: 'The data source reported an error: see the server log',
};
