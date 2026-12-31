export interface RetryLimits {
    readonly firstMs: number;
    readonly maxMs: number;
}

export function retryDelayMs(failures: number, { firstMs, maxMs }: RetryLimits, random: number): number {
    const full = Math.min(firstMs * 2 ** failures, maxMs);

    return full / 2 + (full / 2) * random;
}
