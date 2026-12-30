import { provideHttpClient, type HttpRequest } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { ConnectionStore } from '../../../core/channels';
import { result, type Loadable } from '../../../core/loadable';
import { NOW, utcTime } from '../../../core/time';
import { TelemetryStore } from '../../../domain/telemetry';
import { TIME_FORMAT, TrendChart } from '../../../ui';
import { TRENDS_ROUTES } from '../trends.routes';

const PRESENT = Date.UTC(2026, 11, 26, 12);
const HOUR = 3_600_000;
const iso = (time: number): string => new Date(time).toISOString();

const TAGS = result({ sequence: 1, tags: [{ name: 'WTG01.ActivePower', unit: 'kW' }, { name: 'WTG01.WindSpeed' }] });

async function open(url: string, telemetry: Loadable<unknown> = TAGS) {
    TestBed.configureTestingModule({
        providers: [
            provideRouter([{ path: 'trends', children: TRENDS_ROUTES }]),
            provideHttpClient(),
            provideHttpClientTesting(),
            { provide: TIME_FORMAT, useFactory: utcTime },
            { provide: NOW, useValue: () => new Date(PRESENT) },
            { provide: ConnectionStore, useValue: { longLostSince: signal(null), state: signal('connected') } },
            {
                provide: TelemetryStore,
                useValue: { data: signal(telemetry) },
            },
        ],
    });
    const harness = await RouterTestingHarness.create(url);
    const http = TestBed.inject(HttpTestingController);
    const element = harness.routeNativeElement;

    if (element === null) throw new Error('TrendsScreen did not render an element.');

    /** The one request that is waiting: it is taken, the test answers it. */
    const request = () => http.expectOne(({ url: address }) => address.includes('/api/v1/history/tags/'));
    const text = (selector: string) => element.querySelector(selector)?.textContent.trim() ?? null;

    const drawn = (): TrendChart | null => {
        const found: unknown = harness.fixture.debugElement.queryAll(By.directive(TrendChart)).at(0)?.componentInstance;

        return found instanceof TrendChart ? found : null;
    };

    return { harness, element, drawn, http, request, text };
}

function history(from: number, to: number) {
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

describe('TrendsScreen', () => {
    it('asks for the tag and the range of the address and draws the answer', async () => {
        const { harness, drawn, request, text } = await open('/trends?tag=WTG01.ActivePower&range=6h');
        const { request: sent, flush } = asked(request());

        expect(sent.url).toContain('/WTG01.ActivePower');
        expect([param(sent, 'from'), param(sent, 'to')]).toEqual([iso(PRESENT - 6 * HOUR), iso(PRESENT)]);
        expect(text('hmi-message-text')).toBe('Loading the history…');

        flush(history(PRESENT - 6 * HOUR, PRESENT));
        await harness.fixture.whenStable();

        // What the chart is given, not how it draws it: the drawing can be replaced.
        const chart = drawn();
        expect([chart?.label(), chart?.unit()]).toEqual(['WTG01.ActivePower', 'kW']);
        expect(chart?.spans().map(({ min, state }) => ({ min, state }))).toEqual([{ min: 1000, state: 'unreliable' }]);
        // The last 1.5 s are not written yet: the range ends before them, without a gap.
        expect([chart?.from(), chart?.to()]).toEqual([new Date(PRESENT - 6 * HOUR), new Date(PRESENT - 1500)]);
        expect(text('hmi-message-text')).toBe('');
    });

    it('shows a period of the address, says it is not live and marks no range', async () => {
        const [from, to] = [iso(PRESENT - 3 * HOUR), iso(PRESENT - 2 * HOUR)];
        const { request, text } = await open(`/trends?tag=WTG01.ActivePower&from=${from}&to=${to}`);
        const { request: sent } = asked(request());

        expect([param(sent, 'from'), param(sent, 'to')]).toEqual([from, to]);
        expect(text('.period')).toBe('26 Dec, 09:00:00 to 26 Dec, 10:00:00 UTC, not live');
        expect(text('[aria-current=page]')).toBeNull();
    });

    it('zooms to the selected period and keeps the old chart, marked, until the new one is there', async () => {
        const { harness, element, drawn, request } = await open('/trends?tag=WTG01.ActivePower&range=6h');
        asked(request()).flush(history(PRESENT - 6 * HOUR, PRESENT));
        await harness.fixture.whenStable();
        const chart = drawn();

        chart?.periodSelected.emit({ from: new Date(PRESENT - 2 * HOUR), to: new Date(PRESENT - HOUR) });
        await vi.waitFor(() => {
            expect(TestBed.inject(Router).url).toContain('from=');
        });
        harness.detectChanges();
        const { request: sent, flush } = asked(request());

        expect([param(sent, 'from'), param(sent, 'to')]).toEqual([iso(PRESENT - 2 * HOUR), iso(PRESENT - HOUR)]);
        expect(element.querySelector('.hmi-stale')).not.toBeNull();

        flush(history(PRESENT - 2 * HOUR, PRESENT - HOUR));
        await harness.fixture.whenStable();
        expect(drawn()).toBe(chart);
        expect([chart?.from(), chart?.to()]).toEqual([new Date(PRESENT - 2 * HOUR), new Date(PRESENT - HOUR)]);
        expect(element.querySelector('.hmi-stale')).toBeNull();
    });

    it('zooms and moves by buttons', async () => {
        const { harness, element, request } = await open('/trends?tag=WTG01.ActivePower&range=1h');
        asked(request()).flush(history(PRESENT - HOUR, PRESENT));
        await harness.fixture.whenStable();
        const button = (name: string) =>
            [...element.querySelectorAll('button')].find((found) => found.textContent.trim() === name);

        expect(['Zoom in', 'Zoom out', 'Earlier', 'Later'].map((name) => button(name)?.disabled)).toEqual([
            false,
            true,
            false,
            true,
        ]);

        button('Zoom in')?.click();
        await vi.waitFor(() => {
            expect(TestBed.inject(Router).url).toContain('from=');
        });
        harness.detectChanges();

        expect(param(asked(request()).request, 'from')).toBe(iso(PRESENT - 0.75 * HOUR));
        expect(button('Later')?.disabled).toBe(false);
    });

    it('asks for nothing without a tag and says what to do', async () => {
        const { http, text } = await open('/trends');

        http.expectNone(() => true);
        expect(text('hmi-placeholder')).toBe('Choose a tag to see its history.');
        expect(text('hmi-message-text')).toBe('');
    });

    it('says why there is no tag to choose', async () => {
        const { text } = await open('/trends', { state: 'error', error: 'The SCADA server does not answer.' });

        expect(text('hmi-message-text')).toBe('The SCADA server does not answer.');
    });

    it('keeps the range when another tag is chosen, and never shows the old one under the new name', async () => {
        const { harness, element, drawn, request } = await open('/trends?tag=WTG01.ActivePower&range=24h');
        asked(request()).flush(history(PRESENT - 24 * HOUR, PRESENT));
        await harness.fixture.whenStable();
        const choice = element.querySelector('select');

        if (choice === null) throw new Error('No choice of tags.');
        choice.value = 'WTG01.WindSpeed';
        choice.dispatchEvent(new Event('change'));
        await vi.waitFor(() => {
            expect(TestBed.inject(Router).url).toBe('/trends?tag=WTG01.WindSpeed&range=24h');
        });
        harness.detectChanges();

        expect(asked(request()).request.url).toContain('/WTG01.WindSpeed');
        expect(drawn()).toBeNull();
    });

    it('takes an unknown range for an hour and marks it', async () => {
        const { request, text } = await open('/trends?tag=WTG01.ActivePower&range=year');

        expect(param(asked(request()).request, 'from')).toBe(iso(PRESENT - HOUR));
        expect(text('[aria-current=page]')).toBe('1 h');
    });

    it.each([
        [404, 'The SCADA has no such tag, and no history of it.'],
        [503, 'The SCADA server cannot read its history now. Live values are not affected.'],
        [502, 'The SCADA server does not answer.'],
    ])('says why there is no chart after HTTP %i', async (status, message) => {
        const { harness, element, request, text } = await open('/trends?tag=WTG99.ActivePower');

        asked(request()).fail(status);
        await harness.fixture.whenStable();

        expect(text('hmi-message-text')).toBe(message);
        expect(element.querySelector('select')?.value).toBe('WTG99.ActivePower');
    });
});

/** As the server reads it from the address. */
function param(request: HttpRequest<unknown>, name: string): string | null {
    return new URL(request.urlWithParams, 'http://scada').searchParams.get(name);
}

function asked(testRequest: ReturnType<HttpTestingController['expectOne']>) {
    return {
        request: testRequest.request,
        flush: (body: object) => {
            testRequest.flush(body);
        },
        fail: (status: number) => {
            testRequest.flush(null, { status, statusText: 'Failed' });
        },
    };
}
