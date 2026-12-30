import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';

export type DeviationLevel = 'warning' | 'critical';
export type MessageLevel = 'normal' | DeviationLevel;

export interface Message {
    readonly level: MessageLevel;
    readonly text: string;
}

@Component({
    selector: 'hmi-message-text',
    template: `
        @if (message(); as current) {
            <span [class]="current.level">{{ current.text }}</span>
        }
    `,
    styleUrl: './message-text.style.css',
    host: { '[attr.role]': "announce() ? 'status' : null" },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageText {
    public readonly message = input.required<Message | null>();
    /** For a screen reader. The element must be there before its first message, so give `null`, do not hide it. */
    public readonly announce = input(false, { transform: booleanAttribute });
}
