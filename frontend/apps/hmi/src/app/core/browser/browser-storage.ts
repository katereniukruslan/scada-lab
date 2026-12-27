import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class BrowserStorage {
    private readonly window = inject(DOCUMENT).defaultView;

    public read(key: string): string | null {
        return this.use((storage) => storage.getItem(key), null);
    }

    public write(key: string, value: string): boolean {
        return this.use((storage) => {
            storage.setItem(key, value);

            return true;
        }, false);
    }

    public remove(key: string): void {
        this.use((storage) => {
            storage.removeItem(key);
        }, undefined);
    }

    private use<TResult>(action: (storage: Storage) => TResult, fallback: TResult): TResult {
        try {
            const storage = this.window?.localStorage;

            return storage ? action(storage) : fallback;
        } catch {
            return fallback;
        }
    }
}
