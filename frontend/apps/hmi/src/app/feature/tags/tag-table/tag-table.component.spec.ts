import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, RouterLink } from '@angular/router';

import { renderComponent } from '../../../../testing';
import { Loadable } from '../../../core/loadable';
import { workstationTimeFormat } from '../../../core/time';
import { tagsByName, TagValue } from '../../../domain/telemetry';
import { TIME_FORMAT } from '../../../ui';
import { TagTable } from './tag-table.component';

describe('TagTable', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideRouter([]), { provide: TIME_FORMAT, useValue: workstationTimeFormat }],
        });
    });

    it('keeps the same trend parameters when only the reading changes', async () => {
        const { fixture, change } = await renderComponent(TagTable, {
            telemetry: Loadable.result({ sequence: 0, tags: readings(0) }),
        });
        const link = () => fixture.debugElement.query(By.directive(RouterLink)).injector.get(RouterLink);
        const params = link().queryParams;
        expect(params).toEqual({ tag: 'WTG01.ActivePower' });

        await change({ telemetry: Loadable.result({ sequence: 1, tags: readings(100) }) });
        expect(link().queryParams).toBe(params);

        await change({ telemetry: Loadable.result({ sequence: 2, tags: readings(100, 'WTG02.ActivePower') }) });
        expect(link().queryParams).toEqual({ tag: 'WTG02.ActivePower' });
    });

    it('LIVE-2: marks the last sequence, keeps the trend link and clears the marker on recovery', async () => {
        const { element, change } = await renderComponent(TagTable, { telemetry: Loadable.loading });
        const caption = element.querySelector('caption');
        expect(caption?.textContent.trim()).toBe('Sequence –');

        const tags = readings(0);
        const current = Loadable.result({ sequence: 0, tags });
        await change({ telemetry: current });
        expect(caption?.textContent.trim()).toBe('Sequence 0');

        await change({ telemetry: Loadable.toStale(current) });
        expect(caption?.textContent.trim()).toBe('Last known sequence: 0');
        expect(caption?.classList).toContain('hmi-stale');
        expect(element.querySelector('a')?.getAttribute('href')).toContain('tag=WTG01.ActivePower');

        await change({ telemetry: Loadable.result({ sequence: 1, tags }) });
        expect(caption?.textContent.trim()).toBe('Sequence 1');
        expect(caption?.classList).not.toContain('hmi-stale');
    });
});

function readings(value: number, name = 'WTG01.ActivePower') {
    return tagsByName([
        TagValue.of({
            name,
            source: 'WTG01',
            unit: 'kW',
            value,
            quality: 'Good',
            reason: 'None',
            sourceTimestamp: new Date(0),
            receivedTimestamp: new Date(0),
        }),
    ]);
}
