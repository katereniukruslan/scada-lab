import type { QualityReason } from '@scadalab/domain/telemetry';

/**
 * Why a value is not Good, in the operator's words (ADR-0002, D5; meanings from the server's QualityReason).
 * "No data" alone does not say whether to wait, check the link or fix the configuration.
 */
export function qualityReasonText(reason: QualityReason): string {
  switch (reason) {
    case 'None':
      return '';
    case 'NoDataYet':
      return 'Not polled yet';
    case 'CommFailure':
      return 'No communication with the device';
    case 'ConfigError':
      return 'Configuration error: the device rejects the request';
    case 'InvalidValue':
      return 'The device sent an invalid number';
    case 'DeviceStale':
      return 'Device heartbeat frozen';
  }
}
