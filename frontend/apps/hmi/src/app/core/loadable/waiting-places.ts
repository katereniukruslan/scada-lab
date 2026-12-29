import { computed, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class WaitingPlaces {
    private readonly count = signal(0);

    public readonly any = computed(() => this.count() > 0);

    public begin(): () => void {
        this.count.update((count) => count + 1);

        return () => {
            this.count.update((count) => count - 1);
        };
    }
}
