import type { Alarm } from '../../domain/alarms';
import { alarmView } from './alarm-view';

const ALARM: Alarm = {
    id: 'WTG05.OverPower',
    subject: 'WTG05',
    condition: 'AboveMaximum',
    priority: 'High',
    state: 'Unacknowledged',
    number: 7,
    raisedAt: new Date(0),
    endedAt: null,
};

describe('alarmView', () => {
    it('keeps the waiting indication when the operator lacks permission', () => {
        const view = alarmView(ALARM, { permitted: false, available: true, pending: false });
        expect(view.waiting).toBe(true);
        expect(view.acknowledge).toBeNull();
    });

    it('hides the action once acknowledged', () => {
        const view = alarmView(
            { ...ALARM, state: 'Acknowledged' },
            { permitted: true, available: false, pending: false },
        );
        expect(view.waiting).toBe(false);
        expect(view.acknowledge).toBeNull();
    });

    it('preserves the original alarm and its occurrence while the action changes', () => {
        const ready = alarmView(ALARM, { permitted: true, available: true, pending: false });
        const disconnected = alarmView(ALARM, { permitted: true, available: false, pending: true });
        expect(ready.alarm).toBe(ALARM);
        expect(disconnected.key).toBe(ready.key);
        expect(disconnected.acknowledge).toEqual({ available: false, pending: true });
    });
});
