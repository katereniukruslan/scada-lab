import { formatNumber } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import type { LabTurbine } from '../../../domain/lab';
import { FAULT_INJECTION_TEXTS } from '../fault-injection.texts';

/** Above the cut-out speed of both turbine types, 25 m/s: the turbine stops itself. */
const STORM_MS = 26;
const FULL_POWER = 100;

@Component({
    selector: 'hmi-turbine-faults',
    templateUrl: './turbine-faults.template.html',
    styleUrl: './turbine-faults.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TurbineFaults {
    protected readonly texts = FAULT_INJECTION_TEXTS;

    /** `null`: none is selected. The card keeps its place and says `placeholder`. */
    public readonly turbine = input.required<LabTurbine | null>();
    public readonly placeholder = input('');
    /** A command is running: the buttons take no other one, but stay in place for the keyboard. */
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

    private readonly isWindHeld = computed(() => (this.turbine()?.windHeldMs ?? null) !== null);

    protected readonly linkAction = computed(() =>
        this.turbine()?.offline === true ? FAULT_INJECTION_TEXTS.connect : FAULT_INJECTION_TEXTS.disconnect,
    );

    protected readonly windAction = computed(() =>
        this.isWindHeld() ? FAULT_INJECTION_TEXTS.normalWind : FAULT_INJECTION_TEXTS.storm,
    );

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

    protected toggleLink(): void {
        if (this.busy()) return;
        this.offlineChange.emit(this.turbine()?.offline !== true);
    }

    protected setPower(percent: number): void {
        if (this.busy()) return;
        this.powerChange.emit(percent === FULL_POWER ? null : percent);
    }

    protected toggleWind(): void {
        if (this.busy()) return;
        this.windChange.emit(this.isWindHeld() ? null : STORM_MS);
    }
}
