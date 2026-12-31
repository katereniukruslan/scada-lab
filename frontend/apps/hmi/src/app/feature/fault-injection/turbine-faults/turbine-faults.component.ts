import { formatNumber } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';

import type { LabTurbine } from '../../../domain/lab';
import { Busy } from '../../../ui';
import { FAULT_INJECTION_TEXTS } from '../fault-injection.texts';

const STORM_MS = 26;
const FULL_POWER = 100;

@Component({
    selector: 'hmi-turbine-faults',
    imports: [Busy],
    templateUrl: './turbine-faults.template.html',
    styleUrl: './turbine-faults.style.css',
    host: { class: 'hmi-card' },
})
export class TurbineFaults {
    protected readonly texts = FAULT_INJECTION_TEXTS;

    public readonly turbine = input.required<LabTurbine | null>();
    public readonly placeholder = input('');
    public readonly busy = input(false);

    public readonly offlineChange = output<boolean>();
    public readonly windChange = output<number | null>();
    public readonly powerChange = output<number | null>();

    protected readonly powerSteps = [0, 50, 70, 85, FULL_POWER, 105, 115];
    protected readonly powerPercent = computed(() => {
        const turbine = this.turbine();

        return turbine?.reachable === true ? (turbine.powerPercent ?? FULL_POWER) : null;
    });

    protected readonly disabled = computed(() => this.turbine()?.reachable !== true);

    protected readonly actions = computed(() => {
        const isOffline = this.turbine()?.offline === true;
        const isWindHeld = (this.turbine()?.windHeldMs ?? null) !== null;

        return [
            {
                name: 'connection',
                text: isOffline ? FAULT_INJECTION_TEXTS.connect : FAULT_INJECTION_TEXTS.disconnect,
                run: () => {
                    this.offlineChange.emit(!isOffline);
                },
            },
            {
                name: 'wind',
                text: isWindHeld ? FAULT_INJECTION_TEXTS.normalWind : FAULT_INJECTION_TEXTS.storm,
                run: () => {
                    this.windChange.emit(isWindHeld ? null : STORM_MS);
                },
            },
        ];
    });

    protected readonly state = computed(() => {
        const turbine = this.turbine();

        if (turbine === null) return this.placeholder();
        const { reachable, offline, windSpeedMs, windHeldMs, powerPercent } = turbine;

        if (!reachable) return FAULT_INJECTION_TEXTS.stopped;

        return [
            offline ? FAULT_INJECTION_TEXTS.offline : FAULT_INJECTION_TEXTS.online,
            ...(windSpeedMs === null ? [] : [FAULT_INJECTION_TEXTS.wind(formatNumber(windSpeedMs, 'en-US', '1.1-1'))]),
            ...(windHeldMs === null ? [] : [FAULT_INJECTION_TEXTS.held]),
            ...(powerPercent === null ? [] : [FAULT_INJECTION_TEXTS.powerFault(powerPercent)]),
        ].join(', ');
    });

    protected actionLabel(action: string): string {
        const turbine = this.turbine();

        return turbine === null ? action : FAULT_INJECTION_TEXTS.action(action, turbine.id);
    }

    protected setPower(percent: number): void {
        this.powerChange.emit(percent === FULL_POWER ? null : percent);
    }
}
