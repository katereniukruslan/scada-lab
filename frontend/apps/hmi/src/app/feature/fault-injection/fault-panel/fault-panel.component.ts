import { ChangeDetectionStrategy, Component, computed, inject, model } from '@angular/core';

import { valueOr } from '../../../core/loadable';
import { LabStore, type LabTurbine } from '../../../domain/lab';
import { dataStatus } from '../../../pattern/data-status';
import { StatusLine, type StatusMessage } from '../../../ui';
import { FAULT_INJECTION_TEXTS } from '../fault-injection.texts';
import { TurbineFaults } from '../turbine-faults/turbine-faults.component';

/**
 * Every turbine with what the Lab did to it, then the commands for the selected one. The list stays usable when the SCADA,
 * and with it the diagram, is down.
 */
@Component({
    selector: 'hmi-fault-panel',
    imports: [StatusLine, TurbineFaults],
    templateUrl: './fault-panel.template.html',
    styleUrl: './fault-panel.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FaultPanel {
    protected readonly lab = inject(LabStore);

    protected readonly texts = FAULT_INJECTION_TEXTS;
    protected readonly faultsOf = faultsOf;

    public readonly selected = model.required<string | null>();

    protected readonly turbines = computed(() => valueOr(this.lab.turbines(), []));
    protected readonly turbine = computed(() => this.turbines().find(({ id }) => id === this.selected()) ?? null);
    protected readonly placeholder = computed(() => {
        const id = this.selected();

        if (id === null) return FAULT_INJECTION_TEXTS.hint;
        switch (this.lab.turbines().state) {
            case 'loading':
            case 'error':
                return FAULT_INJECTION_TEXTS.hint;
            case 'result':
            case 'stale':
                return FAULT_INJECTION_TEXTS.notRunning(id);
        }
    });
    protected readonly busy = computed(() => {
        const id = this.selected();

        return this.lab.turbines().state !== 'result' || (id !== null && this.lab.busy().includes(id));
    });

    protected readonly status = computed((): StatusMessage | null => {
        const data = this.lab.turbines();
        const failed = this.lab.failed();

        if (data.state !== 'result') return dataStatus(data, FAULT_INJECTION_TEXTS.loading);
        if (failed !== null) return { level: 'warning', text: FAULT_INJECTION_TEXTS.failed(failed) };

        return data.value.length === 0 ? { level: 'warning', text: FAULT_INJECTION_TEXTS.noTurbines } : null;
    });

    protected setOffline(offline: boolean): void {
        const id = this.turbine()?.id;

        if (id !== undefined) this.lab.setOffline(id, offline);
    }

    protected setWind(speedMs: number | null): void {
        const id = this.turbine()?.id;

        if (id !== undefined) this.lab.setWind(id, speedMs);
    }

    protected setPower(percent: number | null): void {
        const id = this.turbine()?.id;

        if (id !== undefined) this.lab.setPower(id, percent);
    }
}

/** Next to every turbine, so it is clear where something is changed; the SCADA knows nothing of it. */
function faultsOf({ reachable, offline, windHeldMs, powerPercent }: LabTurbine): string {
    if (!reachable) return FAULT_INJECTION_TEXTS.notAnswering;
    const faults = [
        ...(offline ? [FAULT_INJECTION_TEXTS.disconnectedFault] : []),
        ...(windHeldMs === null ? [] : [FAULT_INJECTION_TEXTS.windFault(windHeldMs)]),
        ...(powerPercent === null ? [] : [FAULT_INJECTION_TEXTS.powerFault(powerPercent)]),
    ];

    return faults.length === 0 ? FAULT_INJECTION_TEXTS.noFaults : faults.join(', ');
}
