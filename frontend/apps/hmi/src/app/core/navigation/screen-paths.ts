/** The address of every screen, once: the routes and the links to a screen both take it from here. */
export const SCREEN_PATHS = {
    overview: 'overview',
    alarms: 'alarms',
    trends: 'trends',
    tags: 'tags',
    faultInjection: 'lab/faults',
    gallery: 'gallery',
} as const;

/** The query parameters of the Trends screen: other screens write them into links, Trends reads them. */
export const TREND_PARAMS = { tag: 'tag', range: 'range', from: 'from', to: 'to' } as const;

/** The query parameter of the Alarms screen: the log older than this line. */
export const ALARM_PARAMS = { before: 'before' } as const;

/** For `routerLink`: absolute, so it works from any screen. */
export function screenLink(screen: keyof typeof SCREEN_PATHS): string {
    return `/${SCREEN_PATHS[screen]}`;
}
