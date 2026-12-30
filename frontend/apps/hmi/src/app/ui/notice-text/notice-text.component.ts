import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';

export type DeviationLevel = 'warning' | 'critical';
export type NoticeLevel = 'normal' | DeviationLevel;

export interface Notice {
    readonly level: NoticeLevel;
    readonly text: string;
}

@Component({
    selector: 'hmi-notice-text',
    template: `
        @if (notice(); as current) {
            <span [class]="current.level">{{ current.text }}</span>
        }
    `,
    styleUrl: './notice-text.style.css',
    host: { '[attr.role]': "announce() ? 'status' : null" },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NoticeText {
    public readonly notice = input.required<Notice | null>();
    /** For a screen reader. The element must be there before its first notice, so give `null`, do not hide it. */
    public readonly announce = input(false, { transform: booleanAttribute });
}
