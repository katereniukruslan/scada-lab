import { InjectionToken } from '@angular/core';

export interface ChannelConfig {
    readonly keepAliveMs: number;
    readonly serverTimeoutMs: number;
    readonly longLossMs: number;
}

export const DEFAULT_CHANNEL_CONFIG: ChannelConfig = {
    keepAliveMs: 3_000,
    serverTimeoutMs: 10_000,
    longLossMs: 30_000,
};

export const CHANNEL_CONFIG = new InjectionToken<ChannelConfig>('ChannelConfig', {
    providedIn: 'root',
    factory: () => DEFAULT_CHANNEL_CONFIG,
});
