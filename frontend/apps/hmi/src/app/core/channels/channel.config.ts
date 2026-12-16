import { InjectionToken } from '@angular/core';

export interface ChannelConfig {
    readonly keepAliveMs: number;
    readonly serverTimeoutMs: number;
    readonly requestTimeoutMs: number;
    readonly quickRetriesMs: readonly number[];
    readonly slowRetryMs: number;
}

export const DEFAULT_CHANNEL_CONFIG: ChannelConfig = {
    keepAliveMs: 3_000,
    serverTimeoutMs: 10_000,
    requestTimeoutMs: 5_000,
    quickRetriesMs: [0, 2_000, 5_000],
    slowRetryMs: 10_000,
};

export const CHANNEL_CONFIG = new InjectionToken<ChannelConfig>('ChannelConfig', {
    providedIn: 'root',
    factory: () => DEFAULT_CHANNEL_CONFIG,
});
