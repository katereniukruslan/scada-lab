import { formatNumber } from '@angular/common';
import { Component, computed, input, output, signal } from '@angular/core';

import type { LabTurbine } from '../../../domain/lab';
import { Busy, GuardedClick } from '../../../ui';
import { FAULT_INJECTION_TEXTS } from '../fault-injection.texts';

const STORM_MS = 26;
const FULL_POWER = 100;

@Component({
    selector: 'hmi-turbine-faults',
    imports: [Busy, GuardedClick],
    templateUrl: './turbine-faults.template.html',
    styleUrl: './turbine-faults.style.css',
    host: { class: 'hmi-card' },
})
export class TurbineFaults {
    protected readonly texts = FAULT_INJECTION_TEXTS;

    public readonly turbine = input.required<LabTurbine | null>();
    public readonly placeholder = input('');
    public readonly disabled = input.required<boolean>();
    public readonly busy = input(false);

    public readonly offlineChange = output<boolean>();
    public readonly windChange = output<number | null>();
    public readonly powerChange = output<number | null>();

    protected readonly reviewTarget = signal(false);
    protected readonly powerSteps = [0, 50, 70, 85, FULL_POWER, 105, 115];
    private readonly reachable = computed(() => {
        const turbine = this.turbine();

        return turbine?.state === 'reachable' ? turbine : null;
    });

    protected readonly powerPercent = computed(() => {
        const turbine = this.reachable();

        return turbine === null ? null : (turbine.overrides.powerPercent ?? FULL_POWER);
    });

    protected readonly target = computed(() =>
        this.disabled() || this.busy() ? null : (this.reachable()?.id ?? null),
    );

    protected readonly connectionAction = computed(() =>
        this.reachable()?.overrides.offline
            ? { key: 'connect', label: this.texts.connect, offline: false }
            : { key: 'disconnect', label: this.texts.disconnect, offline: true },
    );

    protected readonly windAction = computed(() =>
        (this.reachable()?.overrides.windSpeedMs ?? null) === null
            ? { key: 'storm', label: this.texts.storm, speed: STORM_MS }
            : { key: 'release', label: this.texts.normalWind, speed: null },
    );

    protected readonly state = computed(() => {
        const turbine = this.turbine();

        if (turbine === null) return this.placeholder();
        if (turbine.state !== 'reachable') return FAULT_INJECTION_TEXTS.stopped;

        const { offline, windSpeedMs: windHeldMs, powerPercent } = turbine.overrides;

        return [
            offline ? FAULT_INJECTION_TEXTS.offline : FAULT_INJECTION_TEXTS.online,
            FAULT_INJECTION_TEXTS.wind(formatNumber(turbine.windSpeedMs, 'en-US', '1.1-1')),
            ...(windHeldMs === null ? [] : [FAULT_INJECTION_TEXTS.held(windHeldMs)]),
            ...(powerPercent === null ? [] : [FAULT_INJECTION_TEXTS.powerFault(powerPercent)]),
        ].join(', ');
    });

    protected actionLabel(action: string): string {
        const turbine = this.turbine();

        return turbine === null ? action : FAULT_INJECTION_TEXTS.action(action, turbine.id);
    }

    protected toggleConnection(): void {
        this.reviewTarget.set(false);
        this.offlineChange.emit(this.connectionAction().offline);
    }

    protected setPower(percent: number): void {
        this.reviewTarget.set(false);
        this.powerChange.emit(percent === FULL_POWER ? null : percent);
    }

    protected toggleWind(): void {
        this.reviewTarget.set(false);
        this.windChange.emit(this.windAction().speed);
    }
}
