export const ERROR_TEXTS = {
    noResponse: 'The SCADA server does not answer.',
    httpStatus: (status: number): string => `The SCADA server answered with HTTP ${String(status)}.`,
    contractMismatch: 'The SCADA server sent data this page does not understand. Reload the page.',
    notLoaded: {
        session: 'The user could not be loaded.',
        tags: 'The tags could not be loaded.',
        plantStructure: 'The plant structure could not be loaded.',
        history: 'The history could not be loaded.',
        events: 'The events could not be loaded.',
        alarms: 'The alarms could not be loaded.',
        alarmLog: 'The log of alarms could not be loaded.',
    },
};
