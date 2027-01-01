import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import type { TagHistoryResponse } from '@scadalab/api/history/model';

import { elements, provideFake } from '../../../../testing';
import { ConnectionStore } from '../../../core/channels';
import { Loadable } from '../../../core/loadable';
import { NOW, workstationTimeFormat } from '../../../core/time';
import { tagsByName, TagValue, TelemetryStore, type KnownTags } from '../../../domain/telemetry';
import { TIME_FORMAT, TrendChart } from '../../../ui';
import { TRENDS_ROUTES } from '../trends.routes';

const PRESENT = Date.UTC(2026, 11, 26, 12);
const HOUR = 3_600_000;
const iso = (time: number): string => new Date(time).toISOString();

function tag(name: string, unit: string): TagValue {
    return TagValue.of({
        name,
        value: 1,
        unit,
        source: 'WTG01',
        quality: 'Good',
        reason: 'None',
        sourceTimestamp: new Date(PRESENT),
        receivedTimestamp: new Date(PRESENT),
    });
}

const TAGS = Loadable.result<KnownTags>({
    sequence: 1,
    tags: tagsByName([tag('WTG01.WindSpeed', 'm/s'), tag('WTG01.ActivePower', 'kW')]),
});

const ELEMENTS = {
    notice: 'screen-notice',
    noTag: 'no-tag',
    chart: 'trend-chart',
    tagChoice: 'tag-choice',
    range: 'range',
    period: 'trend-period',
    zoomIn: 'zoomIn',
    zoomOut: 'zoomOut',
    earlier: 'earlier',
    later: 'later',
} as const;

async function open(url: string, telemetry: Loadable<KnownTags> = TAGS) {
    TestBed.configureTestingModule({
        providers: [
            provideRouter([{ path: 'trends', children: TRENDS_ROUTES }]),
            provideHttpClient(),
            provideHttpClientTesting(),
            { provide: TIME_FORMAT, useValue: workstationTimeFormat },
            { provide: NOW, useValue: () => new Date(PRESENT) },
            provideFake(ConnectionStore, { longLostSince: signal(null) }),
            provideFake(TelemetryStore, { data: signal(telemetry) }),
        ],
    });
    const harness = await RouterTestingHarness.create(url);
    const http = TestBed.inject(HttpTestingController);
    const element = harness.routeNativeElement;

    if (element === null) throw new Error('TrendsScreen did not render an element.');

    /** The one request for a history on its way: what it asks for, and the answer of the server. */
    const historyRequest = () => {
        const sent = http.expectOne((request) => request.url.includes('/api/v1/history/tags/'));
        const asked = new URL(sent.request.urlWithParams, 'http://scada');

        return {
            path: asked.pathname,
            from: asked.searchParams.get('from'),
            to: asked.searchParams.get('to'),
            answer: async (answer: TagHistoryResponse) => {
                sent.flush(answer);
                await harness.fixture.whenStable();
            },
            refuse: async (status: number) => {
                sent.flush(null, { status, statusText: 'Refused' });
                await harness.fixture.whenStable();
            },
        };
    };

    const drawn = (): TrendChart | null => {
        const found: unknown = harness.fixture.debugElement.queryAll(By.directive(TrendChart)).at(0)?.componentInstance;

        return found instanceof TrendChart ? found : null;
    };

    return { harness, screen: elements(element), drawn, http, historyRequest };
}

function history(from: number, to: number): TagHistoryResponse {
    return {
        tag: 'WTG01.ActivePower',
        from: iso(from),
        to: iso(to),
        spans: [
            {
                from: iso(from),
                to: iso(to - 1500),
                min: 1000,
                max: 1000,
                mean: 1000,
                quality: 'Bad',
                reason: 'CommFailure',
            },
        ],
    };
}

function currentRanges(screen: Awaited<ReturnType<typeof open>>['screen']): readonly string[] {
    return screen
        .all(ELEMENTS.range)
        .filter((range) => range.ariaCurrent === 'page')
        .map((range) => range.textContent.trim());
}

describe('TrendsScreen', () => {
    it('asks for the tag and the range of the address and draws the answer', async () => {
        const { screen, drawn, historyRequest } = await open('/trends?tag=WTG01.ActivePower&range=6h');
        const sent = historyRequest();

        expect(sent.path).toContain('/WTG01.ActivePower');
        expect([sent.from, sent.to]).toEqual([iso(PRESENT - 6 * HOUR), iso(PRESENT)]);
        expect(screen.text(ELEMENTS.notice)).toBe('Loading the history…');

        await sent.answer(history(PRESENT - 6 * HOUR, PRESENT));

        const chart = drawn();
        expect([chart?.label(), chart?.unit()]).toEqual(['WTG01.ActivePower', 'kW']);
        expect(chart?.spans().map(({ min, state }) => ({ min, state }))).toEqual([{ min: 1000, state: 'unreliable' }]);
        expect([chart?.from(), chart?.to()]).toEqual([new Date(PRESENT - 6 * HOUR), new Date(PRESENT - 1500)]);
        expect(screen.text(ELEMENTS.notice)).toBe('');
    });

    it('shows a period of the address, says it is not live and marks no range', async () => {
        const [from, to] = [iso(PRESENT - 3 * HOUR), iso(PRESENT - 2 * HOUR)];
        const { screen, historyRequest } = await open(`/trends?tag=WTG01.ActivePower&from=${from}&to=${to}`);
        const sent = historyRequest();

        expect([sent.from, sent.to]).toEqual([from, to]);
        expect(screen.text(ELEMENTS.period)).toBe('26 Dec, 09:00:00 to 26 Dec, 10:00:00 GMT+0, not live');
        expect(currentRanges(screen)).toEqual([]);
    });

    it('zooms to the selected period and keeps the old chart, marked, until the new one is there', async () => {
        const { harness, screen, drawn, historyRequest } = await open('/trends?tag=WTG01.ActivePower&range=6h');
        await historyRequest().answer(history(PRESENT - 6 * HOUR, PRESENT));
        const chart = drawn();

        chart?.periodSelected.emit({ from: new Date(PRESENT - 2 * HOUR), to: new Date(PRESENT - HOUR) });
        await vi.waitFor(() => {
            expect(TestBed.inject(Router).url).toContain('from=');
        });
        harness.detectChanges();
        const sent = historyRequest();

        expect([sent.from, sent.to]).toEqual([iso(PRESENT - 2 * HOUR), iso(PRESENT - HOUR)]);
        expect(screen.get(ELEMENTS.chart).classList).toContain('hmi-stale');

        await sent.answer(history(PRESENT - 2 * HOUR, PRESENT - HOUR));
        expect(drawn()).toBe(chart);
        expect([chart?.from(), chart?.to()]).toEqual([new Date(PRESENT - 2 * HOUR), new Date(PRESENT - HOUR)]);
        expect(screen.get(ELEMENTS.chart).classList).not.toContain('hmi-stale');
    });

    it('zooms and moves by buttons', async () => {
        const { harness, screen, historyRequest } = await open('/trends?tag=WTG01.ActivePower&range=1h');
        await historyRequest().answer(history(PRESENT - HOUR, PRESENT));
        const button = (id: string) => screen.get(id, HTMLButtonElement);
        const steps = [ELEMENTS.zoomIn, ELEMENTS.zoomOut, ELEMENTS.earlier, ELEMENTS.later].map(button);

        expect(steps.map(({ textContent, disabled }) => [textContent.trim(), disabled])).toEqual([
            ['Zoom in', false],
            ['Zoom out', true],
            ['Earlier', false],
            ['Later', true],
        ]);

        button(ELEMENTS.zoomIn).click();
        await vi.waitFor(() => {
            expect(TestBed.inject(Router).url).toContain('from=');
        });
        harness.detectChanges();

        expect(historyRequest().from).toBe(iso(PRESENT - 0.75 * HOUR));
        expect(button(ELEMENTS.later).disabled).toBe(false);
    });

    it('asks for nothing without a tag and says what to do', async () => {
        const { screen, http } = await open('/trends');

        http.expectNone(() => true);
        expect(screen.text(ELEMENTS.noTag)).toBe('Choose a tag to see its history.');
        expect(screen.text(ELEMENTS.notice)).toBe('');
    });

    it('says why there is no tag to choose', async () => {
        const { screen } = await open('/trends', { state: 'error', error: 'The SCADA server does not answer.' });

        expect(screen.text(ELEMENTS.notice)).toBe('The SCADA server does not answer.');
    });

    it('keeps the range when another tag is chosen, and never shows the old one under the new name', async () => {
        const { harness, screen, drawn, historyRequest } = await open('/trends?tag=WTG01.ActivePower&range=24h');
        await historyRequest().answer(history(PRESENT - 24 * HOUR, PRESENT));
        const choice = screen.get(ELEMENTS.tagChoice, HTMLSelectElement);
        choice.value = 'WTG01.WindSpeed';
        choice.dispatchEvent(new Event('change'));
        await vi.waitFor(() => {
            expect(TestBed.inject(Router).url).toBe('/trends?tag=WTG01.WindSpeed&range=24h');
        });
        harness.detectChanges();

        expect(historyRequest().path).toContain('/WTG01.WindSpeed');
        expect(drawn()).toBeNull();
    });

    it('takes an unknown range for an hour and marks it', async () => {
        const { screen, historyRequest } = await open('/trends?tag=WTG01.ActivePower&range=year');

        expect(historyRequest().from).toBe(iso(PRESENT - HOUR));
        expect(currentRanges(screen)).toEqual(['1 h']);
    });

    it('says why there is no chart, and keeps the tag that was asked for', async () => {
        const { screen, historyRequest } = await open('/trends?tag=WTG99.ActivePower');

        await historyRequest().refuse(404);

        expect(screen.text(ELEMENTS.notice)).toBe('The SCADA has no such tag, and no history of it.');
        expect(screen.get(ELEMENTS.tagChoice, HTMLSelectElement).value).toBe('WTG99.ActivePower');
    });
});
