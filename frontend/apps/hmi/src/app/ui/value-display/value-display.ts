import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * How far the operator may trust a value. A view type of ui: it knows no domain (ADR-0014);
 * the pattern that renders a tag maps the tag's quality to it.
 */
export type ValueState = 'reliable' | 'questionable' | 'unreliable';

/**
 * One measured value with its unit. Missing data is shown as "No data", never as 0 (CLAUDE.md, rule 2);
 * a doubtful value keeps its number and gets a text mark, so quality is not shown by colour alone (ADR-0016).
 * Two decimals at most until the tag configuration carries a precision per tag.
 * Skeleton: styles, the accessibility pass and the harness test come with the tag table step.
 */
@Component({
  selector: 'hmi-value-display',
  imports: [DecimalPipe],
  templateUrl: './value-display.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ValueDisplay {
  public readonly value = input.required<number | null>();
  public readonly unit = input.required<string>();
  public readonly state = input.required<ValueState>();

  protected readonly mark = computed(() => {
    switch (this.state()) {
      case 'reliable':
        return null;
      case 'questionable':
        return 'questionable';
      case 'unreliable':
        return 'unreliable';
    }
  });
}
