export const TAGS_TEXTS = {
    empty: 'The SCADA has no tags configured.',
    sequence: (value: number | null): string => `Sequence ${value === null ? '–' : String(value)}`,
    lastSequence: (value: number): string => `Last known sequence: ${String(value)}`,
    tag: 'Tag',
    value: 'Value',
    reason: 'Reason',
    sourceTime: (zone: string): string => `Source time (${zone})`,
};
