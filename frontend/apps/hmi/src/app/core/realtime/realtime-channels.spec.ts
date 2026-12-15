import { TestBed } from '@angular/core/testing';
import { RealtimeChannels } from './realtime-channels';
import { FakeChannels } from './testing/fake-channels';

function setUp(): FakeChannels {
  TestBed.configureTestingModule({ providers: [FakeChannels, { provide: RealtimeChannels, useExisting: FakeChannels }] });
  return TestBed.inject(FakeChannels);
}

describe('RealtimeChannels', () => {
  it('opens one channel per path, however many readers ask (rule 5)', () => {
    const channels = setUp();

    const first = channels.open('/hubs/telemetry');
    const second = channels.open('/hubs/telemetry');

    expect(second).toBe(first);
    expect(channels.opened()).toHaveLength(1);
  });

  it.each([
    ['connecting', 'waiting'],
    ['connected', 'live'],
    ['reconnecting', 'interrupted'],
    ['disconnected', 'interrupted'],
  ] as const)('a %s channel gives a %s feed', (state, liveness) => {
    const channels = setUp();
    const feed = channels.open('/hubs/telemetry').feed('TagChanged', String);

    channels.setState('/hubs/telemetry', state);

    expect(feed.liveness()).toBe(liveness);
  });

  it('feeds only the messages of its name, parsed', () => {
    const channels = setUp();
    const received: number[] = [];
    channels
      .open('/hubs/telemetry')
      .feed('TagChanged', Number)
      .messages.subscribe((value) => received.push(value));

    channels.send('/hubs/telemetry', 'TagChanged', '7');
    channels.send('/hubs/telemetry', 'Other', '8');

    expect(received).toEqual([7]);
  });
});
