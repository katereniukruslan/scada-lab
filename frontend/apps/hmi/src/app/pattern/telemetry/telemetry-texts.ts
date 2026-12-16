import type { QualityReason } from '../../domain/telemetry';

export const TELEMETRY_TEXTS: Readonly<{ connecting: string; stale: string }> = {
    connecting: 'Connecting to the SCADA server…',
    stale: 'Not live. Showing the last received values.',
};

export const REASON_TEXTS: Record<QualityReason, string> = {
    None: '',
    NoDataYet: 'Not polled yet',
    CommFailure: 'No communication with the device',
    ConfigError: 'Configuration error: the device rejects the request',
    InvalidValue: 'The device sent an invalid number',
    DeviceStale: 'Device heartbeat frozen',
};
