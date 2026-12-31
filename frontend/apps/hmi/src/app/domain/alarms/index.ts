export { provideAlarmsApi } from './api/alarms.provider';
export { ALARM_PRIORITIES, needsAcknowledgement, occurrence } from './model/alarm';
export type {
    Alarm,
    AlarmCondition,
    AlarmCount,
    AlarmLogLine,
    AlarmPriority,
    AlarmState,
    AlarmTransition,
} from './model/alarm';
export { alarmLogResource } from './state/alarm-log.resource';
export type { AlarmLogPage } from './state/alarm-log.resource';
export { AlarmsStore } from './state/alarms.store';
