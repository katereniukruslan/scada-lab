import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { ChannelRegistry, ConnectionStore } from '../../../core/channels';
import { FakeChannels } from '../../../core/channels/testing/fake-channels';
import { utcTime } from '../../../core/time';
import { SessionStore, type Permission } from '../../../domain/access';
import { AlarmsStore, provideAlarmsApi } from '../../../domain/alarms';
import { TIME_DISPLAY } from '../../../ui';
import { ALARMS_ROUTES } from '../alarms.routes';
import { AlarmsScreenHarness } from './alarms-screen.component.harness';

const HUB = '/hubs/alarms';
const ACKNOWLEDGE = 'Acknowledge WTG05: Power above the turbine maximum';

function list(sequence: number, state: string | null = 'Unacknowledged') {
    const alarm = {
        id: 'WTG05.OverPower',
        subject: 'WTG05',
        condition: 'AboveMaximum',
        priority: 'High',
        state,
        number: 7,
        raisedAt: '2026-12-27T12:13:46+00:00',
        endedAt: null,
    };

    return { sequence, alarms: state === null ? [] : [alarm] };
}

function logLines(from: number, count: number, user: string | null = null) {
    return {
        lines: Array.from({ length: count }, (_, index) => ({
            id: from - index,
            at: '2026-12-27T12:13:46+00:00',
            alarm: 'WTG05.OverPower',
            subject: 'WTG05',
            condition: 'AboveMaximum',
            priority: 'High',
            transition: user === null ? 'Raised' : 'Acknowledged',
            number: 7,
            user,
        })),
    };
}

/** The whole path without a server: the hub and HTTP are fakes, the store and the components are real. */
async function open(
    url = '/alarms',
    log = logLines(0, 0),
    permissions: readonly Permission[] = ['plant.read', 'alarms.acknowledge'],
) {
    TestBed.configureTestingModule({
        providers: [
            AlarmsStore,
            ConnectionStore,
            provideRouter([{ path: 'alarms', children: ALARMS_ROUTES }]),
            provideHttpClient(),
            provideHttpClientTesting(),
            provideAlarmsApi(),
            { provide: SessionStore, useValue: { may: (asked: Permission) => permissions.includes(asked) } },
            FakeChannels,
            { provide: ChannelRegistry, useExisting: FakeChannels },
            { provide: TIME_DISPLAY, useFactory: utcTime },
        ],
    });
    TestBed.inject(AlarmsStore); // as the header does
    const channels = TestBed.inject(FakeChannels);
    channels.setState(HUB, 'connected');
    const screen = new AlarmsScreenHarness(await RouterTestingHarness.create(url));
    const http = TestBed.inject(HttpTestingController);

    /** The one request to this path that is waiting. */
    const request = (path: string) => http.expectOne(({ url }) => url.endsWith(path));
    const logRequest = request('/api/v1/alarms/log');
    logRequest.flush(log);

    return { screen, channels, request, logRequest };
}

describe('AlarmsScreen', () => {
    it('does not say "no alarms" before a list came', async () => {
        const { screen, request } = await open();
        expect(screen.rows('now')).toEqual(['…']);

        request('/api/v1/alarms').flush(list(1, null));
        await screen.stable();

        expect(screen.rows('now')).toEqual(['No alarms.']);
    });

    it('ALARM-1, CMD-2: acknowledges the occurrence on screen, once, and shows what the server then says', async () => {
        const { screen, channels, request } = await open();
        request('/api/v1/alarms').flush(list(1));
        await screen.stable();
        expect(screen.rows('now')).toEqual([
            'High | WTG05 | Power above the turbine maximum | Active, not acknowledged | 27 Dec, 12:13:46 | Acknowledge',
        ]);

        screen.button(ACKNOWLEDGE)?.click();
        await screen.stable();
        const sent = request('/api/v1/alarms/WTG05.OverPower/acknowledge');
        expect(sent.request.body).toEqual({ number: 7 });
        sent.flush(null, { status: 204, statusText: 'No Content' });
        await screen.stable();
        expect(screen.button(ACKNOWLEDGE)?.disabled).toBe(true); // the list does not show it yet

        channels.send(HUB, 'AlarmsChanged', list(2, 'Acknowledged'));
        await screen.stable();

        expect(screen.rows('now')[0]).toContain('Active, acknowledged');
        expect(screen.button(ACKNOWLEDGE)).toBeNull();
    });

    it('offers no acknowledgement to a user who may not', async () => {
        const { screen, request } = await open('/alarms', logLines(0, 0), ['plant.read']);
        request('/api/v1/alarms').flush(list(1));
        await screen.stable();

        expect(screen.rows('now')[0]).toContain('Active, not acknowledged');
        expect(screen.button(ACKNOWLEDGE)).toBeNull();
    });

    it('says why the server refused', async () => {
        const { screen, request } = await open();
        request('/api/v1/alarms').flush(list(1));
        await screen.stable();

        screen.button(ACKNOWLEDGE)?.click();
        request('/api/v1/alarms/WTG05.OverPower/acknowledge').flush(null, {
            status: 409,
            statusText: 'Conflict',
        });
        await screen.stable();

        expect(screen.status()).toBe('WTG05: the alarm has changed since. Look at it again.');
        expect(screen.button(ACKNOWLEDGE)?.disabled).toBe(false);
    });

    it('says in the log who acknowledged', async () => {
        const { screen, request } = await open('/alarms', logLines(1, 1, 'Anna Nowak'));
        request('/api/v1/alarms').flush(list(1, null));
        await screen.stable();

        expect(screen.rows('log')).toEqual([
            'High | WTG05 | Power above the turbine maximum | Acknowledged | 27 Dec, 12:13:46 | Anna Nowak',
        ]);
    });

    it('opens the page of the log in the address and links to the next', async () => {
        const { screen, request, logRequest } = await open('/alarms?before=100', logLines(99, 26));
        expect(logRequest.request.urlWithParams).toContain('before=100');
        request('/api/v1/alarms').flush(list(1, null));
        await screen.stable();

        expect(screen.rows('log')).toHaveLength(25);
        expect(screen.links()).toEqual(['Newest /alarms', 'Older /alarms?before=75']);
    });
});
