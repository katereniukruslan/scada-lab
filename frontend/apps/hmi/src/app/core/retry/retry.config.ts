import { InjectionToken } from '@angular/core';

import type { RetryLimits } from './retry-delay';

export interface RetryConfig extends RetryLimits {
    readonly requestTimeoutMs: number;
}

export const RETRY_CONFIG = new InjectionToken<RetryConfig>('RetryConfig', {
    factory: () => ({ requestTimeoutMs: 5_000, firstMs: 1_000, maxMs: 30_000 }),
});
