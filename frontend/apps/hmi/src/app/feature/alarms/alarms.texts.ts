import type { AlarmCondition, AlarmPriority, AlarmState, AlarmTransition } from '../../domain/alarms';

export const ALARMS_TEXTS = {
    connecting: 'Connecting to the SCADA server…',
    loadingLog: 'Loading the log…',
    list: 'Alarms now',
    empty: 'No alarms.',
    log: 'What happened',
    logEmpty: 'Nothing has happened yet.',
    logEnd: 'Nothing older is stored.',
    /** In place of the rows; why, the status line says. */
    missing: { loading: '…', error: 'No data' },
    pages: 'Pages of the log',
    newest: 'Newest',
    older: 'Older',
    acknowledge: 'Acknowledge',
    /** The name of the button: ten buttons "Acknowledge" say nothing to a screen reader. */
    acknowledgeAlarm: (subject: string, condition: string): string => `Acknowledge ${subject}: ${condition}`,
    priority: 'Priority',
    subject: 'Object',
    condition: 'Alarm',
    state: 'State',
    event: 'Event',
    action: 'Action',
    raisedAt: (zone: string): string => `Raised (${zone})`,
    endedAt: (zone: string): string => `Over (${zone})`,
    at: (zone: string): string => `Time (${zone})`,
};

export const PRIORITY_TEXTS: Record<AlarmPriority, string> = { High: 'High', Medium: 'Medium', Low: 'Low' };

export const CONDITION_TEXTS: Record<AlarmCondition, string> = {
    AboveRated: 'Power above the rated power',
    AboveMaximum: 'Power above the turbine maximum',
    NoData: 'No data from the turbine',
    SourceSilent: 'No link to the data source',
};

export const STATE_TEXTS: Record<AlarmState, string> = {
    Normal: '',
    Unacknowledged: 'Active, not acknowledged',
    Acknowledged: 'Active, acknowledged',
    ReturnedUnacknowledged: 'Over, not acknowledged',
};

export const TRANSITION_TEXTS: Record<AlarmTransition, string> = {
    Raised: 'Raised',
    Worsened: 'Became worse',
    Eased: 'Became less serious',
    Ended: 'Over',
    Acknowledged: 'Acknowledged',
};
