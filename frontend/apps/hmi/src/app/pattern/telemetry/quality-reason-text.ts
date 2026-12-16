import type { QualityReason } from '../../domain/telemetry';
import { REASON_TEXTS } from './telemetry.texts';

export function qualityReasonText(reason: QualityReason): string {
    return REASON_TEXTS[reason];
}
