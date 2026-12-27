import type { TrendSpan } from '../../../ui';

/** Made-up values, not simulator output: each sample shows one thing the chart must not hide. */
export interface TrendSample {
    readonly name: 'changes' | 'day' | 'nothing';
    readonly from: Date;
    readonly to: Date;
    readonly spans: readonly TrendSpan[];
}

const START = Date.UTC(2026, 11, 26, 10);
const MINUTE = 60 * 1000;
const at = (minute: number): Date => new Date(START + minute * MINUTE);

function span(
    from: number,
    to: number,
    min: number | null,
    max = min,
    state: TrendSpan['state'] = 'reliable',
): TrendSpan {
    const mean = min === null || max === null ? null : (min + max) / 2;

    return { from: at(from), to: at(to), min, max, mean, state };
}

/** A day in 5-minute pieces: a slow wave with noise, one short peak, one minute of bad quality, a night without SCADA. */
function day(): readonly TrendSpan[] {
    const spans: TrendSpan[] = [];

    for (let minute = 0; minute < 24 * 60; minute += 5) {
        if (minute >= 720 && minute < 780) continue;
        const middle = 1900 + 900 * Math.sin(minute / 230) + 120 * Math.sin(minute / 17);
        const noise = 90 + 60 * Math.sin(minute / 7);

        if (minute === 1000) {
            spans.push(span(minute, minute + 4, middle - noise, middle + noise));
            spans.push(span(minute + 4, minute + 5, middle, middle, 'unreliable'));
        } else {
            spans.push(span(minute, minute + 5, middle - noise, minute === 400 ? 3580 : middle + noise));
        }
    }

    return spans;
}

export const TREND_SAMPLES: readonly TrendSample[] = [
    {
        name: 'changes',
        from: at(0),
        to: at(15),
        spans: [
            span(0, 1.5, 1480),
            span(1.5, 2.5, 1510),
            span(2.5, 4, 1620),
            span(4, 5.5, 1590),
            span(5.5, 7, 1590, 1590, 'questionable'),
            span(7, 9, 1590, 1590, 'unreliable'),
            span(9, 9.7, 1720),
            span(9.7, 10, 1690),
            span(12, 13, null, null, 'unreliable'),
            span(13, 14.2, 1540),
            span(14.2, 15, 1575),
        ],
    },
    { name: 'day', from: at(0), to: at(24 * 60), spans: day() },
    { name: 'nothing', from: at(0), to: at(60), spans: [] },
];
