import { InjectionToken } from '@angular/core';

export interface ChannelConfig {
    readonly keepAliveMs: number;
    readonly serverTimeoutMs: number;
    readonly requestTimeoutMs: number;
}

export const DEFAULT_CHANNEL_CONFIG: ChannelConfig = {
    keepAliveMs: 3_000,
    serverTimeoutMs: 10_000,
    requestTimeoutMs: 5_000,
};

export const CHANNEL_CONFIG = new InjectionToken<ChannelConfig>('ChannelConfig', {
    providedIn: 'root',
    factory: () => DEFAULT_CHANNEL_CONFIG,
});
