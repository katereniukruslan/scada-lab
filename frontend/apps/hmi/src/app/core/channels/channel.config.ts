import { InjectionToken } from '@angular/core';

import type { RetryLimits } from './model/retry-delay';

export interface ChannelConfig {
    readonly keepAliveMs: number;
    readonly serverTimeoutMs: number;
    readonly requestTimeoutMs: number;
    readonly retry: RetryLimits;
    readonly longLossMs: number;
}

export const DEFAULT_CHANNEL_CONFIG: ChannelConfig = {
    keepAliveMs: 3_000,
    serverTimeoutMs: 10_000,
    requestTimeoutMs: 5_000,
    retry: { firstMs: 1_000, maxMs: 30_000 },
    longLossMs: 30_000,
};

export const CHANNEL_CONFIG = new InjectionToken<ChannelConfig>('ChannelConfig', {
    providedIn: 'root',
    factory: () => DEFAULT_CHANNEL_CONFIG,
});
