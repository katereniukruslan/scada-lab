import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ConnectionStore } from '../../../core/channels';
import { Loadable } from '../../../core/loadable';
import { LabStore, type LabTurbine } from '../../../domain/lab';
import { TagValue, TelemetryStore } from '../../../domain/telemetry';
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

async function render(turbines: readonly LabTurbine[]) {
    const commands: unknown[] = [];
    const telemetry = { data: signal(Loadable.result({ sequence: 1, tags: [POWER] })) };
    const lab = {
        turbines: signal(Loadable.result(turbines)),
        busy: signal<readonly string[]>([]),
        failed: signal(null),
        refresh: () => commands.push('refresh'),
        setOffline: (...command: unknown[]) => commands.push(command),
        setWind: (...command: unknown[]) => commands.push(command),
    };
    TestBed.configureTestingModule({
        providers: [
            { provide: TelemetryStore, useValue: telemetry },
            { provide: ConnectionStore, useValue: { longLostSince: signal(null) } },
        ],
    });
    TestBed.overrideComponent(FaultInjectionScreen, { set: { providers: [{ provide: LabStore, useValue: lab }] } });
    const fixture = TestBed.createComponent(FaultInjectionScreen);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) throw new Error('FaultInjectionScreen did not render an element.');
    const click = async (selector: string) => {
        element.querySelector(selector)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await fixture.whenStable();
    };

    return { element, lab, commands, click, fixture };
}

describe('FaultInjectionScreen', () => {
    it('acts on the turbine selected on the diagram, and a click on the diagram alone does nothing', async () => {
        const { element, commands, click } = await render([turbine('WTG01'), turbine('WTG05')]);

        expect(element.querySelector('hmi-turbine-faults h3')?.textContent).toBe('Not selected');
        expect(element.querySelector<HTMLButtonElement>('hmi-turbine-faults button')?.disabled).toBe(true);

        await click('[data-node="WTG05"]');

        expect(element.querySelector('hmi-turbine-faults h3')?.textContent).toBe('WTG05');
        expect(element.querySelector('.turbines [aria-pressed="true"]')?.textContent).toContain('WTG05');
        expect(commands).toEqual([]);

        await click('hmi-turbine-faults button');

        expect(commands).toEqual([['WTG05', true]]);
    });

    it('marks on the diagram the turbine chosen in the list', async () => {
        const { element, click } = await render([turbine('WTG01'), turbine('WTG05')]);

        await click('.turbines button');

        expect(element.querySelector('[data-node="WTG01"]')?.getAttribute('aria-pressed')).toBe('true');
    });

    it('says when the selected turbine does not run here', async () => {
        const { element, click } = await render([turbine('WTG01')]);

        await click('[data-node="WTG05"]');

        expect(element.querySelector('hmi-fault-panel')?.textContent).toContain('WTG05 does not run on this machine.');
    });

    it('offers the list again while the Lab service does not answer and every command is locked', async () => {
        const { element, lab, commands, click, fixture } = await render([turbine('WTG01')]);
        await click('.turbines button');
        lab.turbines.set({ state: 'stale', last: [turbine('WTG01')], error: 'No answer.' });
        await fixture.whenStable();

        expect(element.querySelector('.turbines')?.classList).toContain('hmi-stale');
        await click('hmi-turbine-faults button');
        expect(element.querySelector('hmi-turbine-faults button')?.getAttribute('aria-disabled')).toBe('true');
        expect(commands).toEqual([]);

        await click('.refresh');

        expect(commands).toEqual(['refresh']);
    });

    it('names at every turbine what the Lab did to it', async () => {
        const { element } = await render([
            turbine('WTG01'),
            turbine('WTG03', { offline: true, windHeldMs: 26, powerPercent: 70 }),
            turbine('WTG04', { reachable: false }),
        ]);

        expect([...element.querySelectorAll('.turbines span')].map((faults) => faults.textContent)).toEqual([
            'no faults',
            'disconnected, wind 26 m/s, power 70 %',
            'not running',
        ]);
    });
});
