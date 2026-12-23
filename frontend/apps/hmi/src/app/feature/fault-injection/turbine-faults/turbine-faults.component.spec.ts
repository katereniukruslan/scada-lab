import { TestBed } from '@angular/core/testing';

import type { LabTurbine } from '../../../domain/lab';
import { TurbineFaults } from './turbine-faults.component';

const WTG03: LabTurbine = { id: 'WTG03', reachable: true, offline: false, windSpeedMs: 9.04, windHeldMs: null };

async function render(turbine: LabTurbine, busy = false) {
    const fixture = TestBed.createComponent(TurbineFaults);
    fixture.componentRef.setInput('turbine', turbine);
    fixture.componentRef.setInput('busy', busy);
    const events: (boolean | number | null)[] = [];
    fixture.componentInstance.offlineChange.subscribe((offline) => events.push(offline));
    fixture.componentInstance.windChange.subscribe((speed) => events.push(speed));
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) {
        throw new Error('TurbineFaults did not render an element.');
    }
    const buttons = [...element.querySelectorAll('button')];

    return { events, buttons, text: element.querySelector('p')?.textContent };
}

describe('TurbineFaults', () => {
    it('disconnects a turbine and calls a storm', async () => {
        const { events, buttons, text } = await render(WTG03);

        expect(text).toBe('Connected, wind 9.0 m/s');
        expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
            'Disconnect: WTG03',
            'Storm: WTG03',
        ]);
        buttons.forEach((button) => {
            button.click();
        });
        expect(events).toEqual([true, 26]);
    });

    it('offers the way back', async () => {
        const { events, buttons, text } = await render({ ...WTG03, offline: true, windSpeedMs: 26, windHeldMs: 26 });

        expect(text).toBe('Disconnected, wind 26.0 m/s, held by hand');
        buttons.forEach((button) => {
            button.click();
        });
        expect(events).toEqual([false, null]);
    });

    it.each([
        ['a command is running', WTG03, true],
        ['the simulator does not answer', { ...WTG03, reachable: false }, false],
    ])('allows no command while %s', async (_case, turbine, busy) => {
        const { buttons } = await render(turbine, busy);

        expect(buttons.every((button) => button.disabled)).toBe(true);
    });
});
