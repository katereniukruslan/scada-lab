import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterFailure, LOADING, outdated, result, WaitingPlaces, type Loadable } from '../../core/loadable';
import { Loaded } from './loaded.directive';

@Component({
    selector: 'hmi-list',
    imports: [Loaded],
    template: `
        <ul *hmiLoaded="data(); empty: 'There are none.'; let names">
            @for (name of names; track name) {
                <li>{{ name.toUpperCase() }}</li>
            }
        </ul>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class List {
    public readonly data = signal<Loadable<readonly string[]>>(LOADING);
}

@Component({
    selector: 'hmi-rows',
    imports: [Loaded],
    template: `
        <table>
            <thead>
                <tr>
                    <th>Name</th>
                    <th>Length</th>
                </tr>
            </thead>
            <tbody *hmiLoaded="data(); empty: empty(); let names">
                @for (name of names; track name) {
                    <tr>
                        <td>{{ name }}</td>
                        <td>{{ name.length }}</td>
                    </tr>
                }
            </tbody>
        </table>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class Rows {
    public readonly data = signal<Loadable<readonly string[]>>(LOADING);
    public readonly empty = signal('There are none.');
}

async function render() {
    const fixture = TestBed.createComponent(List);
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) throw new Error('List did not render an element.');
    const show = async (data: Loadable<readonly string[]>) => {
        fixture.componentInstance.data.set(data);
        await fixture.whenStable();
    };
    await fixture.whenStable();

    return { fixture, show, element, text: () => element.textContent.trim(), list: () => element.querySelector('ul') };
}

describe('*hmiLoaded', () => {
    it('LIVE-3: never takes missing data for an empty list', async () => {
        const { show, element, text } = await render();
        expect(text()).toBe('…');

        await show({ state: 'error', error: 'why' });
        expect(text()).toBe('No data');

        await show(result([]));
        expect(text()).toBe('There are none.');

        const said = element.querySelector('hmi-empty-state');
        await show(result([])); // the next update says the same
        expect(element.querySelector('hmi-empty-state')).toBe(said);

        await show(outdated(result([])));
        expect(text()).toBe('No data');
    });

    it('LIVE-2: marks old values, and only them, in the same element', async () => {
        const { show, text, list } = await render();
        await show(result(['a']));
        const drawn = list();
        expect([text(), drawn?.classList.contains('hmi-stale')]).toEqual(['A', false]);

        await show(afterFailure(result(['a']), 'why'));
        expect([text(), drawn?.classList.contains('hmi-stale')]).toEqual(['A', true]);

        await show(result(['a', 'b']));
        expect([text(), drawn?.classList.contains('hmi-stale')]).toEqual(['AB', false]);
        expect(list()).toBe(drawn);
    });

    it('takes the values away when they are not known any more', async () => {
        const { show, text, list } = await render();
        await show(result(['a']));

        await show(LOADING);

        expect(list()).toBeNull();
        expect(text()).toBe('…');
    });

    it('counts as waiting only while nothing came yet', async () => {
        const { fixture, show } = await render();
        const { any } = TestBed.inject(WaitingPlaces);
        expect(any()).toBe(true);

        await show({ state: 'error', error: 'why' });
        expect(any()).toBe(false);

        await show(LOADING);
        await show(result(['a']));
        expect(any()).toBe(false);

        await show(LOADING);
        fixture.destroy(); // the user left before the data came
        expect(any()).toBe(false);
    });
});

describe('*hmiLoaded on a tbody', () => {
    it('keeps the head and says in one whole row why there are no others', async () => {
        const fixture = TestBed.createComponent(Rows);
        const { data, empty } = fixture.componentInstance;
        const element: unknown = fixture.nativeElement;

        if (!(element instanceof HTMLElement)) throw new Error('Rows did not render an element.');
        const body = async () => {
            await fixture.whenStable();
            expect(element.querySelectorAll('table > thead')).toHaveLength(1);
            expect(element.querySelectorAll('table > tbody')).toHaveLength(1);

            return [...element.querySelectorAll('tbody td')].map((cell) => [
                cell.textContent.trim(),
                cell.getAttribute('colspan'),
            ]);
        };

        expect(await body()).toEqual([['…', '2']]);

        data.set({ state: 'error', error: 'why' });
        expect(await body()).toEqual([['No data', '2']]);

        data.set(result([]));
        expect(await body()).toEqual([['There are none.', '2']]);

        empty.set('There are no more.');
        expect(await body()).toEqual([['There are no more.', '2']]);

        data.set(outdated(result(['a'])));
        expect(await body()).toEqual([
            ['a', null],
            ['1', null],
        ]);
        expect(element.querySelector('tbody')?.classList.contains('hmi-stale')).toBe(true);
    });
});
