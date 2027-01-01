import { elements, renderComponent } from '../../../../testing';
import type { LabTurbine } from '../../../domain/lab';
import { TurbineFaults } from './turbine-faults.component';

const WTG03: LabTurbine = {
    id: 'WTG03',
    state: 'reachable',
    windSpeedMs: 9.04,
    overrides: { offline: false, windSpeedMs: null, powerPercent: null },
};

const ELEMENTS = {
    state: 'faults-state',
    connection: 'connection',
    wind: 'wind',
    powerStep: 'power-step',
} as const;

async function render(turbine: LabTurbine, busy = false, disabled = false) {
    const { fixture, element, change } = await renderComponent(TurbineFaults, { turbine, busy, disabled });
    const events: (boolean | number | null)[] = [];
    fixture.componentInstance.offlineChange.subscribe((offline) => events.push(offline));
    fixture.componentInstance.windChange.subscribe((speed) => events.push(speed));
    fixture.componentInstance.powerChange.subscribe((percent) => events.push(percent));
    const { all, get, text } = elements(element);
    const buttons = [get(ELEMENTS.connection), get(ELEMENTS.wind)];

    return { events, buttons, change, element, fixture, power: all(ELEMENTS.powerStep), text: text(ELEMENTS.state) };
}

function press(button: HTMLElement): () => void {
    const pointer = (type: string) =>
        button.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', pointerId: 1, detail: 1 }));
    pointer('pointermove');
    pointer('pointerdown');

    return () => {
        pointer('click');
    };
}

describe('TurbineFaults', () => {
    it.each([0, 1, 2])('rejects a change of turbine during a press on control %i', async (index) => {
        const { buttons, power, change, events, element, fixture } = await render(WTG03);
        const button = [...buttons, ...power][index];

        if (!button) throw new Error('Missing control.');
        const release = press(button);
        await change({ turbine: { ...WTG03, id: 'WTG04' } });
        release();
        await fixture.whenStable();
        expect(events).toEqual([]);
        expect(element.textContent).toContain('Command not sent');
        press(button)();
        expect(events).toHaveLength(1);
    });

    it.each([0, 1])('rejects a reversed toggle on the same turbine for control %i', async (index) => {
        const { buttons, change, events } = await render(WTG03);
        const button = buttons[index];

        if (!button) throw new Error('Missing control.');
        const release = press(button);
        await change({ turbine: { ...WTG03, overrides: { ...WTG03.overrides, offline: true, windSpeedMs: 26 } } });
        release();
        expect(events).toEqual([]);
    });

    it('keeps a press when only the observed wind changes', async () => {
        const { buttons, change, events } = await render(WTG03);
        const button = buttons[1];

        if (!button) throw new Error('Missing wind control.');
        const release = press(button);
        await change({ turbine: { ...WTG03, windSpeedMs: 11 } });
        release();
        expect(events).toEqual([26]);
    });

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

    it('shows no power setting when the service port is unreachable', async () => {
        const { text, power } = await render({ id: 'WTG03', state: 'unreachable' }, false, true);
        expect(text).toBe('The simulator does not answer');
        expect(power.every((button) => button.getAttribute('aria-pressed') === 'false')).toBe(true);
    });

    it('allows reconnecting with zero wind and keeps zero power distinct from full power', async () => {
        const { text, buttons, power, events } = await render({
            ...WTG03,
            windSpeedMs: 0,
            overrides: { offline: true, windSpeedMs: null, powerPercent: 0 },
        });
        expect(text).toBe('Disconnected, wind 0.0 m/s, power 0 %');
        expect(power[0]?.getAttribute('aria-pressed')).toBe('true');
        buttons[0]?.click();
        expect(events).toEqual([false]);
    });

    it('offers the way back', async () => {
        const { events, buttons, text } = await render({
            ...WTG03,
            overrides: { ...WTG03.overrides, offline: true, windSpeedMs: 26 },
        });

        expect(text).toBe('Disconnected, wind 9.0 m/s, override 26 m/s');
        buttons.forEach((button) => {
            button.click();
        });
        expect(events).toEqual([false, null]);
    });

    it('changes the power, marks the step in use, and 100 % means no fault', async () => {
        const { events, power, text } = await render({ ...WTG03, overrides: { ...WTG03.overrides, powerPercent: 70 } });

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
        expect(
            all.every((button) => !button.hasAttribute('disabled') && button.getAttribute('aria-disabled') === 'true'),
        ).toBe(true);
    });

    it('disables every command when controls are unavailable', async () => {
        const { buttons, power } = await render(WTG03, false, true);

        expect([...buttons, ...power].every((button) => button.hasAttribute('disabled'))).toBe(true);
    });
});
