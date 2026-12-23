import { ChangeDetectionStrategy, Component, computed, inject, model } from '@angular/core';

import { LabStore, type LabTurbine } from '../../../domain/lab';
import { StatusLine, type StatusMessage } from '../../../ui';
import { FAULT_INJECTION_TEXTS } from '../fault-injection.texts';
import { TurbineFaults } from '../turbine-faults/turbine-faults.component';

/**
 * What the Lab can do to the selected turbine. All of it is there before a turbine is selected or the Lab service answers. The list beside the diagram stays usable when the SCADA, and with it the
 * diagram, is down.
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

    public readonly selected = model.required<string | null>();

    protected readonly turbines = computed(() => this.lab.turbines() ?? []);
    protected readonly turbine = computed(() => this.turbines().find(({ id }) => id === this.selected()) ?? null);
    protected readonly placeholder = computed(() => {
        const id = this.selected();

        return id === null || this.lab.turbines() === null
            ? FAULT_INJECTION_TEXTS.hint
            : FAULT_INJECTION_TEXTS.notRunning(id);
    });
    protected readonly busy = computed(() => {
        const id = this.selected();

        return !this.lab.available() || (id !== null && this.lab.busy().includes(id));
    });

    /** The panel shows one turbine; this keeps the faults of the others in sight. */
    protected readonly activeFaults = computed(() => {
        const faults = this.turbines().flatMap((turbine) => faultsOf(turbine));

        return faults.length === 0 ? FAULT_INJECTION_TEXTS.noFaults : faults.join(', ');
    });

    protected readonly status = computed((): StatusMessage | null => {
        const failed = this.lab.failed();

        if (!this.lab.available()) return { level: 'critical', text: FAULT_INJECTION_TEXTS.unavailable };
        if (failed !== null) return { level: 'warning', text: FAULT_INJECTION_TEXTS.failed(failed) };
        if (this.lab.isLoading()) return { level: 'normal', text: FAULT_INJECTION_TEXTS.loading };

        return this.turbines().length === 0 ? { level: 'warning', text: FAULT_INJECTION_TEXTS.noTurbines } : null;
    });

    protected setOffline(offline: boolean): void {
        const id = this.turbine()?.id;

        if (id !== undefined) this.lab.setOffline(id, offline);
    }

    protected setWind(speedMs: number | null): void {
        const id = this.turbine()?.id;

        if (id !== undefined) this.lab.setWind(id, speedMs);
    }
}

function faultsOf({ id, offline, windHeldMs }: LabTurbine): readonly string[] {
    return [
        ...(offline ? [`${id} ${FAULT_INJECTION_TEXTS.disconnectedFault}`] : []),
        ...(windHeldMs === null ? [] : [`${id} ${FAULT_INJECTION_TEXTS.windFault}`]),
    ];
}
