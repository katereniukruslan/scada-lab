import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { elements, hostElement, provideFake } from '../../../../testing';
import { ConnectionStore } from '../../../core/channels';
import { Loadable } from '../../../core/loadable';
import { LabStore, type LabTurbine } from '../../../domain/lab';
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

function turbine(id: string, changes: Partial<LabTurbine> = {}): LabTurbine {
    return { id, reachable: true, offline: false, windSpeedMs: 9, windHeldMs: null, powerPercent: null, ...changes };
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
        isBusy: () => false,
        failed: signal(null),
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

    return { screen, node, lab, commands, click, fixture };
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

    it('LIVE-2: while the Lab service does not answer the turbines look old, no command is sent, and the list is offered again', async () => {
        const { screen, lab, commands, click, fixture } = await render([turbine('WTG01')]);
        await click(screen.all(ELEMENTS.turbine)[0]);
        lab.turbines.set({ state: 'stale', last: [turbine('WTG01')], error: 'No answer.' });
        await fixture.whenStable();

        expect(screen.get(ELEMENTS.turbines).classList).toContain('hmi-stale');
        expect(screen.get(ELEMENTS.card).classList).toContain('hmi-stale');
        await click(screen.get(ELEMENTS.connection));
        expect(screen.get(ELEMENTS.connection).getAttribute('aria-disabled')).toBe('true');
        expect(commands).toEqual([]);

        await click(screen.get(ELEMENTS.refresh));

        expect(commands).toEqual(['refresh']);
    });

    it('names at every turbine what the Lab did to it', async () => {
        const { screen } = await render([
            turbine('WTG01'),
            turbine('WTG03', { offline: true, windHeldMs: 26, powerPercent: 70 }),
            turbine('WTG04', { reachable: false }),
        ]);

        expect(screen.all(ELEMENTS.faults).map((faults) => faults.textContent)).toEqual([
            'no faults',
            'disconnected, wind 26 m/s, power 70 %',
            'not running',
        ]);
    });
});
