export const ERROR_TEXTS = {
    noResponse: 'The SCADA server does not answer.',
    httpStatus: (status: number): string => `The SCADA server answered with HTTP ${String(status)}.`,
    notLoaded: {
        tags: 'The tags could not be loaded.',
        events: 'The events could not be loaded.',
    },
};
