import { TestBed } from '@angular/core/testing';
import { RealtimeChannels } from '../realtime';
import { FakeChannels } from '../realtime/testing/fake-channels';
import { ScadaLink } from './scada-link';

function setUp(): { channels: FakeChannels; link: ScadaLink } {
  TestBed.configureTestingModule({ providers: [FakeChannels, { provide: RealtimeChannels, useExisting: FakeChannels }] });
  return { channels: TestBed.inject(FakeChannels), link: TestBed.inject(ScadaLink) };
}

describe('ScadaLink', () => {
  it('claims nothing while no screen opened a channel', () => {
    expect(setUp().link.state()).toBeNull();
  });

  it('follows the state of an open channel', () => {
    const { channels, link } = setUp();
    channels.open('/hubs/telemetry');

    channels.setState('/hubs/telemetry', 'connected');

    expect(link.state()).toBe('connected');
  });

  it('never hides a broken channel behind a healthy one', () => {
    const { channels, link } = setUp();
    channels.open('/hubs/telemetry');
    channels.open('/hubs/alarms');

    channels.setState('/hubs/telemetry', 'connected');
    channels.setState('/hubs/alarms', 'reconnecting');

    expect(link.state()).toBe('reconnecting');
  });
});
