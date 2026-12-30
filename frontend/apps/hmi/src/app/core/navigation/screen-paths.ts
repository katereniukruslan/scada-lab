export const SCREEN_PATHS = {
    overview: 'overview',
    alarms: 'alarms',
    trends: 'trends',
    tags: 'tags',
    faultInjection: 'lab/faults',
    gallery: 'gallery',
} as const;

export const TREND_PARAMS = { tag: 'tag', range: 'range', from: 'from', to: 'to' } as const;

export const ALARM_PARAMS = { before: 'before' } as const;

export function screenLink(screen: keyof typeof SCREEN_PATHS): string {
    return `/${SCREEN_PATHS[screen]}`;
}
