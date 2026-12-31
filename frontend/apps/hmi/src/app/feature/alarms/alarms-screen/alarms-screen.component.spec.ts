import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import type { AlarmListResponse, AlarmLogResponse } from '@scadalab/api/alarms/model';

import { ChannelRegistry, ConnectionStore } from '../../../core/channels';
import { FakeChannels } from '../../../core/channels/testing/fake-channels';
import { workstationTimeFormat } from '../../../core/time';
import { MAY, type Permission } from '../../../domain/access';
import { AlarmsStore, provideAlarmsApi, type AlarmState } from '../../../domain/alarms';
import { TIME_FORMAT } from '../../../ui';
import { ALARMS_ROUTES } from '../alarms.routes';
import { AlarmsScreenHarness } from './alarms-screen.component.harness';

const HUB = '/hubs/alarms';
const ACKNOWLEDGE = 'Acknowledge WTG05: Power above the turbine maximum';

function list(sequence: number, state: AlarmState | null = 'Unacknowledged'): AlarmListResponse {
    if (state === null) return { sequence, alarms: [] };
    const alarm: AlarmListResponse['alarms'][number] = {
        id: 'WTG05.OverPower',
        subject: 'WTG05',
        condition: 'AboveMaximum',
        priority: 'High',
        state,
        number: 7,
        raisedAt: '2026-12-27T12:13:46+00:00',
        endedAt: null,
    };

    return { sequence, alarms: [alarm] };
}

function logLines(from: number, count: number, user: string | null = null): AlarmLogResponse {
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
            { provide: MAY, useValue: (asked: Permission) => permissions.includes(asked) },
            FakeChannels,
            { provide: ChannelRegistry, useExisting: FakeChannels },
            { provide: TIME_FORMAT, useValue: workstationTimeFormat },
        ],
    });
    TestBed.inject(AlarmsStore);
    const channels = TestBed.inject(FakeChannels);
    channels.setState(HUB, 'connected');
    const screen = new AlarmsScreenHarness(await RouterTestingHarness.create(url));
    const http = TestBed.inject(HttpTestingController);

    const request = (path: string) => http.expectOne(({ url }) => url.endsWith(path));
    const logRequest = request('/api/v1/alarms/log');
    logRequest.flush(log);

    const server = {
        logUrl: logRequest.request.urlWithParams,
        sendsAlarms: async (alarms: AlarmListResponse) => {
            request('/api/v1/alarms').flush(alarms);
            await screen.stable();
        },
        pushesAlarms: async (alarms: AlarmListResponse) => {
            channels.send(HUB, 'AlarmsChanged', alarms);
            await screen.stable();
        },
        /** Answers the acknowledgement on its way and gives back what was asked for. */
        answersAcknowledgement: async (status: 204 | 409): Promise<unknown> => {
            const sent = request('/api/v1/alarms/WTG05.OverPower/acknowledge');
            sent.flush(null, { status, statusText: 'Answer' });
            await screen.stable();

            return sent.request.body;
        },
    };

    return { screen, server };
}

describe('AlarmsScreen', () => {
    it('does not say "no alarms" before a list came', async () => {
        const { screen, server } = await open();
        expect(screen.rows('now')).toEqual(['…']);

        await server.sendsAlarms(list(1, null));

        expect(screen.rows('now')).toEqual(['No alarms.']);
    });

    it('ALARM-1, CMD-2: acknowledges the occurrence on screen, once, and shows what the server then says', async () => {
        const { screen, server } = await open();
        await server.sendsAlarms(list(1));
        expect(screen.rows('now')).toEqual([
            'High | WTG05 | Power above the turbine maximum | Active, not acknowledged | 27 Dec, 12:13:46 | Acknowledge',
        ]);

        screen.button(ACKNOWLEDGE)?.click();
        await screen.stable();
        expect(await server.answersAcknowledgement(204)).toEqual({ number: 7 });
        expect(screen.isBusy(ACKNOWLEDGE)).toBe(true);

        await server.pushesAlarms(list(2, 'Acknowledged'));

        expect(screen.rows('now')[0]).toContain('Active, acknowledged');
        expect(screen.button(ACKNOWLEDGE)).toBeNull();
    });

    it('ALARM-1: a button in focus does not become the button of a worse occurrence', async () => {
        const { screen, server } = await open();
        await server.sendsAlarms(list(1));
        const before = screen.button(ACKNOWLEDGE);
        before?.focus();

        const { alarms } = list(2);
        await server.pushesAlarms({ sequence: 2, alarms: alarms.map((alarm) => ({ ...alarm, number: 8 })) });

        const after = screen.button(ACKNOWLEDGE);
        expect(after).not.toBeNull();
        expect(after).not.toBe(before);
        expect(document.activeElement).not.toBe(after);
    });

    it('offers no acknowledgement to a user who may not', async () => {
        const { screen, server } = await open('/alarms', logLines(0, 0), ['plant.read']);
        await server.sendsAlarms(list(1));

        expect(screen.rows('now')[0]).toContain('Active, not acknowledged');
        expect(screen.button(ACKNOWLEDGE)).toBeNull();
    });

    it('says why the server refused', async () => {
        const { screen, server } = await open();
        await server.sendsAlarms(list(1));

        screen.button(ACKNOWLEDGE)?.click();
        await server.answersAcknowledgement(409);

        expect(screen.notice()).toBe('WTG05: the alarm has changed since. Look at it again.');
        expect(screen.isBusy(ACKNOWLEDGE)).toBe(false);
    });

    it('says in the log who acknowledged', async () => {
        const { screen, server } = await open('/alarms', logLines(1, 1, 'Anna Nowak'));
        await server.sendsAlarms(list(1, null));

        expect(screen.rows('log')).toEqual([
            'High | WTG05 | Power above the turbine maximum | Acknowledged | 27 Dec, 12:13:46 | Anna Nowak',
        ]);
    });

    it('opens the page of the log in the address and links to the next', async () => {
        const { screen, server } = await open('/alarms?before=100', logLines(99, 26));
        expect(server.logUrl).toContain('before=100');
        await server.sendsAlarms(list(1, null));

        expect(screen.rows('log')).toHaveLength(25);
        expect(screen.links()).toEqual(['Newest /alarms', 'Older /alarms?before=75']);
    });
});
