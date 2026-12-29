import { DOCUMENT, inject, Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class PageLoad {
    private readonly window = inject(DOCUMENT).defaultView;

    public replace(url: string): void {
        this.window?.addEventListener('pageshow', ({ persisted }) => {
            if (persisted) {
                this.window?.location.reload();
            }
        });

        this.window?.location.replace(url);
    }
}
