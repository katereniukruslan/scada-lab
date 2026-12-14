import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The tag table screen (stage 0, week 3), loaded lazily.
 * Skeleton: the table with live values comes with the tag store and TelemetryStream.
 */
@Component({
  selector: 'hmi-tags-page',
  template: `
    <h2>Tags</h2>
    <p>The tag table is not implemented yet.</p>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagsPage {}
