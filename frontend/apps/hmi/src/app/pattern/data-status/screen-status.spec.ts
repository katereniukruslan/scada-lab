import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ConnectionStore } from '../../core/channels';
import type { StatusMessage } from '../../ui';
import { screenStatus } from './screen-status';

describe('screenStatus', () => {
    it('says the first message that applies, and nothing while the header says that the link is gone', () => {
        const longLostSince = signal<Date | null>(null);
        const first = signal<StatusMessage | null>({ level: 'critical', text: 'first' });
        TestBed.configureTestingModule({ providers: [{ provide: ConnectionStore, useValue: { longLostSince } }] });
        const status = TestBed.runInInjectionContext(() =>
            screenStatus(first, () => ({ level: 'warning', text: 'second' })),
        );
        expect(status()?.text).toBe('first');

        first.set(null);
        expect(status()?.text).toBe('second');

        longLostSince.set(new Date(0));
        expect(status()).toBeNull();
    });
});
