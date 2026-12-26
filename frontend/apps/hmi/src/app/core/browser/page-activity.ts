import { DOCUMENT, inject, Injectable } from '@angular/core';

import { filter, fromEvent, merge, type Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PageActivity {
    private readonly document = inject(DOCUMENT);

    public readonly wakeUps: Observable<unknown> = this.watch();

    public isHidden(): boolean {
        return this.document.visibilityState === 'hidden';
    }

    private watch(): Observable<unknown> {
        const window = this.document.defaultView;
        const shown = fromEvent(this.document, 'visibilitychange').pipe(filter(() => !this.isHidden()));

        return window === null ? shown : merge(fromEvent(window, 'online'), shown);
    }
}
