import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TagStore } from '../../core/telemetry';
import { LiveValue, qualityReasonText } from '../../pattern/live-value';
import { StatusText, UtcTime } from '../../ui';

/**
 * The tag table (stage 0), ISA-101 level 4 Diagnostics (ADR-0023): every tag with its value, quality, the reason
 * for a bad quality and source time, live: snapshot + deltas through TagStore (ADR-0006).
 */
@Component({
  selector: 'hmi-tags-screen',
  imports: [LiveValue, StatusText, UtcTime],
  templateUrl: './tags-screen.html',
  styleUrl: './tags-screen.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagsScreen {
  protected readonly store = inject(TagStore);
  protected readonly reasonText = qualityReasonText;
}
