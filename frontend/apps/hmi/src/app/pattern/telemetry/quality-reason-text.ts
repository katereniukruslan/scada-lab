import type { QualityReason } from '../../domain/telemetry';
import { REASON_TEXTS } from './telemetry-texts';

/**
 * Why a value is not Good, in the operator's words (ADR-0002, D5; meanings from the server's QualityReason).
 * "No data" alone does not say whether to wait, check the link or fix the configuration.
 */
export function qualityReasonText(reason: QualityReason): string {
    return REASON_TEXTS[reason];
}
