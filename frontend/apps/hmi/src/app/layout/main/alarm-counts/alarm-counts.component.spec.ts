import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { elements, renderComponent } from '../../../../testing';
import { Loadable } from '../../../core/loadable';
import type { AlarmCount, AlarmPriority } from '../../../domain/alarms';
import { AlarmCounts } from './alarm-counts.component';

const NONE: AlarmCount = { all: 0, unacknowledged: 0 };

const ELEMENTS = {
    count: 'alarm-count',
    summary: 'alarm-summary',
} as const;

async function render(counts: Loadable<Record<AlarmPriority, AlarmCount>>) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const { element } = await renderComponent(AlarmCounts, { counts });
    const { all, get, text } = elements(element);

    return {
        seen: all(ELEMENTS.count).map((count) => count.textContent.trim()),
        spoken: text(ELEMENTS.summary),
        role: get(ELEMENTS.summary).role,
    };
}

describe('AlarmCounts', () => {
    it('says the counts in words too, and how many wait for an acknowledgement', async () => {
        const counts = {
            High: { all: 1, unacknowledged: 1 },
            Medium: NONE,
            Low: { all: 2, unacknowledged: 1 },
        };

        expect(await render(Loadable.result(counts))).toEqual({
            seen: ['1', '0', '2'],
            spoken: 'Alarms: 1 high, 2 low. Not acknowledged: 2.',
            role: 'status',
        });
    });

    it('shows no zeros while nothing is known', async () => {
        expect(await render(Loadable.loading)).toMatchObject({ seen: ['…', '…', '…'], spoken: 'Alarms: not known.' });
    });

    it('says that the counts are old', async () => {
        const none = { High: NONE, Medium: NONE, Low: NONE };

        expect((await render(Loadable.result(none))).spoken).toBe('No alarms.');
        TestBed.resetTestingModule();
        expect((await render({ state: 'stale', last: none, error: null })).spoken).toBe('No alarms. Not live.');
    });
});
