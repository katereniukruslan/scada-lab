import { DatePipe } from '@angular/common';
import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';

import { UTC_TIME_TEXTS } from './utc-time.texts';

@Component({
    selector: 'hmi-utc-time',
    imports: [DatePipe],
    templateUrl: './utc-time.template.html',
    styleUrl: './utc-time.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UtcTime {
    protected readonly texts = UTC_TIME_TEXTS;

    public readonly time = input.required<Date | null>();
    public readonly zone = input(false, { transform: booleanAttribute });
}
