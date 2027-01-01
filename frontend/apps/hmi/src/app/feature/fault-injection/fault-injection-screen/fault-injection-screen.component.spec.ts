import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { elements, hostElement, provideFake } from '../../../../testing';
import { ConnectionStore } from '../../../core/channels';
import { Loadable } from '../../../core/loadable';
import { LabStore, type LabCommandIssue, type LabTurbine } from '../../../domain/lab';
import { tagsByName, TagValue, TelemetryStore } from '../../../domain/telemetry';
import { FaultInjectionScreen } from './fault-injection-screen.component';

const AT = new Date('2026-12-30T10:00:00Z');

const POWER = TagValue.of({
    name: 'WTG05.ActivePower',
    value: 1800,
    unit: 'kW',
    source: 'TurbineGateway',
    quality: 'Good',
    reason: 'None',
    sourceTimestamp: AT,
    receivedTimestamp: AT,
});

function turbine(
    id: string,
    changes: Partial<Extract<LabTurbine, { state: 'reachable' }>['overrides']> = {},
): LabTurbine {
    return {
        id,
        state: 'reachable',
        windSpeedMs: 9,
        overrides: { offline: false, windSpeedMs: null, powerPercent: null, ...changes },
    };
}

const ELEMENTS = {
    turbines: 'lab-turbines',
    turbine: 'lab-turbine',
    faults: 'lab-faults',
    refresh: 'refresh',
    card: 'selected-turbine',
    selected: 'faults-turbine',
    state: 'faults-state',
    connection: 'connection',
} as const;

async function render(turbines: readonly LabTurbine[]) {
    const commands: unknown[] = [];
    const telemetry = { data: signal(Loadable.result({ sequence: 1, tags: tagsByName([POWER]) })) };
    const lab = {
        turbines: signal(Loadable.result(turbines)),
        canControl: signal(true),
        isBusy: () => false,
        commandIssues: signal<readonly LabCommandIssue[]>([]),
        refresh: () => commands.push('refresh'),
        setOffline: (...command: unknown[]) => commands.push(command),
        setWind: (...command: unknown[]) => commands.push(command),
    };
    TestBed.configureTestingModule({
        providers: [
            provideFake(TelemetryStore, telemetry),
            provideFake(ConnectionStore, { longLostSince: signal(null) }),
        ],
    });
    TestBed.overrideComponent(FaultInjectionScreen, { set: { providers: [provideFake(LabStore, lab)] } });
    const fixture = TestBed.createComponent(FaultInjectionScreen);
    await fixture.whenStable();
    const element = hostElement(fixture);
    const screen = elements(element);
    const node = (id: string) => element.querySelector(`[data-node="${id}"]`);
    const click = async (target: Element | null | undefined) => {
        target?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await fixture.whenStable();
    };

    return { screen, node, lab, telemetry, commands, click, fixture };
}

describe('FaultInjectionScreen', () => {
    it('acts on the turbine selected on the diagram, and a click on the diagram alone does nothing', async () => {
        const { screen, node, commands, click } = await render([turbine('WTG01'), turbine('WTG05')]);

        expect(screen.text(ELEMENTS.selected)).toBe('Not selected');
        expect(screen.get(ELEMENTS.connection, HTMLButtonElement).disabled).toBe(true);

        await click(node('WTG05'));

        expect(screen.text(ELEMENTS.selected)).toBe('WTG05');
        expect(screen.all(ELEMENTS.turbine).map((one) => one.ariaPressed)).toEqual(['false', 'true']);
        expect(commands).toEqual([]);

        await click(screen.get(ELEMENTS.connection));

        expect(commands).toEqual([['WTG05', true]]);
    });

    it('marks on the diagram the turbine chosen in the list', async () => {
        const { screen, node, click } = await render([turbine('WTG01'), turbine('WTG05')]);

        await click(screen.all(ELEMENTS.turbine)[0]);

        expect(node('WTG01')?.getAttribute('aria-pressed')).toBe('true');
    });

    it('says when the selected turbine does not run here', async () => {
        const { screen, node, click } = await render([turbine('WTG01')]);

        await click(node('WTG05'));

        expect(screen.text(ELEMENTS.state)).toBe('WTG05 does not run on this machine.');
    });

    it('disables the commands of a turbine that does not respond', async () => {
        const { screen, lab, click } = await render([{ id: 'WTG04', state: 'unreachable' }]);
        lab.canControl.set(false);

        await click(screen.all(ELEMENTS.turbine)[0]);

        expect(screen.get(ELEMENTS.connection, HTMLButtonElement).disabled).toBe(true);
    });

    it('CMD-3: SCADA telemetry loss still allows reconnecting a simulator through Lab', async () => {
        const { screen, telemetry, commands, click, fixture } = await render([turbine('WTG01', { offline: true })]);
        await click(screen.all(ELEMENTS.turbine)[0]);
        telemetry.data.update(Loadable.toStale);
        await fixture.whenStable();
        screen.get(ELEMENTS.connection, HTMLButtonElement).click();
        expect(commands).toEqual([['WTG01', false]]);
    });

    it('LIVE-2: while the Lab service does not answer the turbines look old, no command is sent, and the list is offered again', async () => {
        const { screen, lab, commands, click, fixture } = await render([turbine('WTG01')]);
        await click(screen.all(ELEMENTS.turbine)[0]);
        lab.canControl.set(false);
        lab.turbines.set({ state: 'stale', last: [turbine('WTG01')], error: 'No answer.' });
        await fixture.whenStable();

        expect(screen.get(ELEMENTS.turbines).classList).toContain('hmi-stale');
        expect(screen.get(ELEMENTS.card).classList).toContain('hmi-stale');
        const button = screen.get(ELEMENTS.connection, HTMLButtonElement);
        expect(button.getAttribute('aria-disabled')).toBe('true');
        expect(button.disabled).toBe(false); // it would lose the focus (WCAG 2.4.3)
        button.click();
        expect(commands).toEqual([]);

        await click(screen.get(ELEMENTS.refresh));

        expect(commands).toEqual(['refresh']);
    });

    it('keeps rejection and uncertainty visible even when the readback fails', async () => {
        const { lab, fixture } = await render([turbine('WTG01'), turbine('WTG02')]);
        lab.commandIssues.set([
            { id: 'WTG01', outcome: 'rejected' },
            { id: 'WTG02', outcome: 'unknown' },
        ]);
        await fixture.whenStable();

        expect(hostElement(fixture).textContent).toContain(
            'The Lab rejected the command for WTG01. Command outcome unknown for WTG02.',
        );
        lab.turbines.set(Loadable.afterFailure(lab.turbines(), 'Readback unavailable.'));
        await fixture.whenStable();
        expect(hostElement(fixture).textContent).toContain(
            'Readback unavailable. The Lab rejected the command for WTG01. Command outcome unknown for WTG02.',
        );
    });

    it('names at every turbine what the Lab did to it', async () => {
        const { screen } = await render([
            turbine('WTG01'),
            turbine('WTG03', { offline: true, windSpeedMs: 26, powerPercent: 70 }),
            { id: 'WTG04', state: 'unreachable' },
        ]);

        expect(screen.all(ELEMENTS.faults).map((faults) => faults.textContent)).toEqual([
            'no faults',
            'disconnected, wind 26 m/s, power 70 %',
            'not responding',
        ]);
    });
});
