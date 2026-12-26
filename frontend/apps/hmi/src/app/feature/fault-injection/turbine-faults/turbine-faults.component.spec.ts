import { TestBed } from '@angular/core/testing';

import type { LabTurbine } from '../../../domain/lab';
import { TurbineFaults } from './turbine-faults.component';

const WTG03: LabTurbine = {
    id: 'WTG03',
    reachable: true,
    offline: false,
    windSpeedMs: 9.04,
    windHeldMs: null,
    powerPercent: null,
};

async function render(turbine: LabTurbine, busy = false) {
    const fixture = TestBed.createComponent(TurbineFaults);
    fixture.componentRef.setInput('turbine', turbine);
    fixture.componentRef.setInput('busy', busy);
    const events: (boolean | number | null)[] = [];
    fixture.componentInstance.offlineChange.subscribe((offline) => events.push(offline));
    fixture.componentInstance.windChange.subscribe((speed) => events.push(speed));
    fixture.componentInstance.powerChange.subscribe((percent) => events.push(percent));
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) {
        throw new Error('TurbineFaults did not render an element.');
    }
    const buttons = [...element.querySelectorAll<HTMLButtonElement>('.actions button')];
    const power = [...element.querySelectorAll<HTMLButtonElement>('.power button')];

    return { events, buttons, power, text: element.querySelector('p')?.textContent };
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

    it('changes the power, marks the step in use, and 100 % means no fault', async () => {
        const { events, power, text } = await render({ ...WTG03, powerPercent: 70 });

        expect(text).toBe('Connected, wind 9.0 m/s, power 70 %');
        expect(power.map((button) => button.getAttribute('aria-pressed'))).toEqual([
            'false',
            'false',
            'true',
            'false',
            'false',
            'false',
            'false',
        ]);
        power[0]?.click();
        power[4]?.click();
        power[6]?.click();
        expect(events).toEqual([0, null, 115]);
    });

    it('takes no command while one is running, and keeps the focus on the pressed button (WCAG 2.4.3)', async () => {
        const { events, buttons, power } = await render(WTG03, true);
        const all = [...buttons, ...power];

        all.forEach((button) => {
            button.click();
        });
        expect(events).toEqual([]);
        // A disabled button would lose the focus, and the keyboard would start again from the top of the page.
        expect(all.every((button) => !button.disabled && button.getAttribute('aria-disabled') === 'true')).toBe(true);
    });

    it('allows no command while the simulator does not answer', async () => {
        const { buttons, power } = await render({ ...WTG03, reachable: false });

        expect([...buttons, ...power].every((button) => button.disabled)).toBe(true);
    });
});
