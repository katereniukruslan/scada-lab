import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { TagDelta, TagSnapshot, TagValue } from '@scadalab/domain/telemetry';
import { type Observable, Subject, throwError } from 'rxjs';
import type { ParseResult } from './api/hub-messages';
import { TelemetryApi } from './api/telemetry-api';
import { TagStore } from './tag-store';
import { TELEMETRY_STREAM, type TelemetryStream } from './telemetry-stream';

function tag(name: string, value: number): TagValue {
  return { name, value, unit: 'kW', quality: 'Good', reason: 'None', sourceTimestamp: null, receivedTimestamp: null };
}

function change(sequence: number, name: string, value: number): ParseResult<TagDelta> {
  return { ok: true, value: { sequence, tag: tag(name, value) } };
}

/** A fake server: the test decides when the hub connects, what it pushes and what each snapshot request returns. */
function setUp() {
  const connected = new Subject<void>();
  const changes = new Subject<ParseResult<TagDelta>>();
  const snapshots: Subject<TagSnapshot>[] = [];
  const stream: TelemetryStream = { liveness: signal('live'), connected, messages: changes };
  const api = {
    getSnapshot: (): Observable<TagSnapshot> => {
      const answer = new Subject<TagSnapshot>();
      snapshots.push(answer);
      return answer;
    },
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: TelemetryApi, useValue: api },
      { provide: TELEMETRY_STREAM, useValue: stream },
    ],
  });
  const store = TestBed.inject(TagStore);
  const values = () => store.tags().map((t) => `${t.name}=${String(t.value)}`);
  return { store, connected, changes, snapshots, values };
}

describe('TagStore (ADR-0006)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('waits for the connection, then requests a snapshot and applies changes newer than it', () => {
    const { store, connected, changes, snapshots, values } = setUp();
    expect(store.state()).toEqual({ status: 'loading' });
    expect(snapshots).toHaveLength(0);

    connected.next();
    changes.next(change(11, 'WTG01.ActivePower', 110)); // arrives before the snapshot answer
    snapshots[0]?.next({ sequence: 10, tags: [tag('WTG02.ActivePower', 200), tag('WTG01.ActivePower', 100)] });

    expect(values()).toEqual(['WTG01.ActivePower=110', 'WTG02.ActivePower=200']); // also sorted by name
    changes.next(change(12, 'WTG02.ActivePower', 220));
    expect(values()).toEqual(['WTG01.ActivePower=110', 'WTG02.ActivePower=220']);
  });

  it('after a lost change, requests a new snapshot and keeps the last values meanwhile', () => {
    const { connected, changes, snapshots, values } = setUp();
    connected.next();
    snapshots[0]?.next({ sequence: 10, tags: [tag('WTG01.ActivePower', 100)] });

    changes.next(change(12, 'WTG01.ActivePower', 120)); // 11 is missing

    expect(snapshots).toHaveLength(2);
    expect(values()).toEqual(['WTG01.ActivePower=100']);
    snapshots[1]?.next({ sequence: 12, tags: [tag('WTG01.ActivePower', 120)] });
    expect(values()).toEqual(['WTG01.ActivePower=120']);
  });

  it('starts over on every reconnect', () => {
    const { connected, snapshots, values } = setUp();
    connected.next();
    snapshots[0]?.next({ sequence: 10, tags: [tag('WTG01.ActivePower', 100)] });

    connected.next();

    expect(snapshots).toHaveLength(2);
    expect(values()).toEqual(['WTG01.ActivePower=100']);
  });

  it('starts over on a message that does not match the contract', () => {
    const { connected, changes, snapshots } = setUp();
    connected.next();
    snapshots[0]?.next({ sequence: 10, tags: [] });

    changes.next({ ok: false, error: 'tag.quality: invalid option' });

    expect(snapshots).toHaveLength(2);
  });

  it('says what failed and retries the snapshot after 5 s', () => {
    vi.useFakeTimers();
    const connected = new Subject<void>();
    let requests = 0;
    TestBed.configureTestingModule({
      providers: [
        {
          provide: TelemetryApi,
          useValue: {
            getSnapshot: () => {
              requests++;
              return throwError(() => new HttpErrorResponse({ status: 502 }));
            },
          },
        },
        {
          provide: TELEMETRY_STREAM,
          useValue: { liveness: signal('live'), connected, messages: new Subject() },
        },
      ],
    });
    const store = TestBed.inject(TagStore);

    connected.next();

    expect(store.state()).toEqual({ status: 'error', message: 'The SCADA server does not answer.' });
    vi.advanceTimersByTime(5_000);
    expect(requests).toBe(2);
  });

  it('names the status when the server answers with an error', () => {
    const { store, connected, snapshots } = setUp();
    connected.next();

    snapshots[0]?.error(new HttpErrorResponse({ status: 500 }));

    expect(store.state()).toEqual({ status: 'error', message: 'The SCADA server answered with HTTP 500.' });
  });
});
