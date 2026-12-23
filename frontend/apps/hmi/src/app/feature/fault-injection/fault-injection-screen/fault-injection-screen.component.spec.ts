import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LabStore, type LabTurbine } from '../../../domain/lab';
import { TagStore, type TagValue } from '../../../domain/telemetry';
import { FaultInjectionScreen } from './fault-injection-screen.component';

const POWER: TagValue = {
    name: 'WTG05.ActivePower',
    value: 1800,
    unit: 'kW',
    source: 'TurbineGateway',
    quality: 'Good',
    reason: 'None',
    sourceTimestamp: null,
    receivedTimestamp: null,
};

function turbine(id: string, changes: Partial<LabTurbine> = {}): LabTurbine {
    return { id, reachable: true, offline: false, windSpeedMs: 9, windHeldMs: null, ...changes };
}

async function render(turbines: readonly LabTurbine[]) {
    const commands: unknown[] = [];
    const telemetry = {
        tags: signal([POWER]),
        isLoading: signal(false),
        error: signal(null),
        hasData: signal(true),
        isLive: signal(true),
    };
    const lab = {
        turbines: signal(turbines),
        available: signal(true),
        isLoading: signal(false),
        busy: signal<readonly string[]>([]),
        failed: signal(null),
        setOffline: (...command: unknown[]) => commands.push(command),
        setWind: (...command: unknown[]) => commands.push(command),
    };
    TestBed.configureTestingModule({ providers: [{ provide: TagStore, useValue: telemetry }] });
    TestBed.overrideComponent(FaultInjectionScreen, { set: { providers: [{ provide: LabStore, useValue: lab }] } });
    const fixture = TestBed.createComponent(FaultInjectionScreen);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) throw new Error('FaultInjectionScreen did not render an element.');
    const click = async (selector: string) => {
        element.querySelector(selector)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await fixture.whenStable();
    };

    return { element, commands, click, fixture, select: element.querySelector('select') };
}

describe('FaultInjectionScreen', () => {
    it('acts on the turbine selected on the diagram, and a click on the diagram alone does nothing', async () => {
        const { element, commands, click, select } = await render([turbine('WTG01'), turbine('WTG05')]);

        expect(element.querySelector('hmi-turbine-faults h3')?.textContent).toBe('Not selected');
        expect(element.querySelector<HTMLButtonElement>('hmi-turbine-faults button')?.disabled).toBe(true);

        await click('[data-node="WTG05"]');

        expect(element.querySelector('hmi-turbine-faults h3')?.textContent).toBe('WTG05');
        expect(select?.value).toBe('WTG05');
        expect(commands).toEqual([]);

        await click('hmi-turbine-faults button');

        expect(commands).toEqual([['WTG05', true]]);
    });

    it('marks on the diagram the turbine chosen in the list', async () => {
        const { element, fixture, select } = await render([turbine('WTG01'), turbine('WTG05')]);

        if (select === null) throw new Error('There is no list of turbines.');
        select.value = 'WTG01';
        select.dispatchEvent(new Event('change'));
        await fixture.whenStable();

        expect(element.querySelector('[data-node="WTG01"]')?.getAttribute('aria-pressed')).toBe('true');
    });

    it('says when the selected turbine does not run here', async () => {
        const { element, click } = await render([turbine('WTG01')]);

        await click('[data-node="WTG05"]');

        expect(element.querySelector('hmi-fault-panel')?.textContent).toContain('WTG05 does not run on this machine.');
    });

    it('keeps the faults of the other turbines in sight', async () => {
        const { element } = await render([turbine('WTG01', { windHeldMs: 26 }), turbine('WTG03', { offline: true })]);

        expect(element.querySelector('hmi-fault-panel')?.textContent).toContain(
            'Active faults: WTG01 wind held, WTG03 disconnected',
        );
    });
});
