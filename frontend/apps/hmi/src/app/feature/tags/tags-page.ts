import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TagStore } from '../../core/telemetry';
import { LiveValue, qualityReasonText } from '../../pattern/live-value';
import { PageHeader } from '../../ui';

/**
 * The tag table (stage 0), ISA-101 level 4 Diagnostics (ADR-0023): every tag with its value, quality, the reason
 * for a bad quality and source time, from the snapshot.
 * Step 2: the values change on reload; live updates come with the SignalR deltas (ADR-0006).
 */
@Component({
  selector: 'hmi-tags-page',
  imports: [DatePipe, LiveValue, PageHeader],
  templateUrl: './tags-page.html',
  styleUrl: './tags-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagsPage {
  protected readonly store = inject(TagStore);
  protected readonly reasonText = qualityReasonText;

  public constructor() {
    this.store.load();
  }
}
