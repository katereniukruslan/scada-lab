import { Component, computed, inject, model } from '@angular/core';

import { Loadable } from '../../../core/loadable';
import { LabStore, type LabTurbine } from '../../../domain/lab';
import { loadableNotice } from '../../../pattern/loadable';
import { NoticeText, type Notice } from '../../../ui';
import { FAULT_INJECTION_TEXTS } from '../fault-injection.texts';
import { TurbineFaults } from '../turbine-faults/turbine-faults.component';

@Component({
    selector: 'hmi-fault-panel',
    imports: [NoticeText, TurbineFaults],
    templateUrl: './fault-panel.template.html',
    styleUrl: './fault-panel.style.css',
})
export class FaultPanel {
    protected readonly lab = inject(LabStore);

    protected readonly texts = FAULT_INJECTION_TEXTS;
    protected readonly faultsOf = faultsOf;

    public readonly selected = model.required<string | null>();

    protected readonly turbines = computed(() => Loadable.lastKnownOr(this.lab.turbines(), []));
    protected readonly turbine = computed(() => this.turbines().find(({ id }) => id === this.selected()) ?? null);
    protected readonly placeholder = computed(() => {
        const id = this.selected();

        if (id === null || !Loadable.hasValue(this.lab.turbines())) return FAULT_INJECTION_TEXTS.hint;

        return FAULT_INJECTION_TEXTS.notRunning(id);
    });
    protected readonly disabled = computed(() => this.turbine()?.state !== 'reachable');
    // An old list is made new in a moment, and a disabled button would lose the focus meanwhile.
    protected readonly busy = computed(() => {
        const turbine = this.turbine();

        return turbine?.state === 'reachable' && (this.lab.isBusy(turbine.id) || !this.lab.canControl(turbine.id));
    });

    protected readonly notice = computed((): Notice | null => {
        const data = this.lab.turbines();
        const status = loadableNotice(data, FAULT_INJECTION_TEXTS.loading);
        const issues = this.lab.commandIssues();

        if (issues.length > 0) {
            const messages = issues.map(({ id, outcome }) => FAULT_INJECTION_TEXTS[outcome](id));

            if (status) messages.unshift(status.text);

            return { level: status?.level === 'critical' ? 'critical' : 'warning', text: messages.join(' ') };
        }
        if (!Loadable.isCurrent(data)) return status;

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

function faultsOf(turbine: LabTurbine): string {
    console.info('Inspecting turbine for faults:', turbine);

    if (turbine.state !== 'reachable') return FAULT_INJECTION_TEXTS.notAnswering;

    const { offline, windSpeedMs: windHeldMs, powerPercent } = turbine.overrides;
    const faults = [
        ...(offline ? [FAULT_INJECTION_TEXTS.disconnectedFault] : []),
        ...(windHeldMs === null ? [] : [FAULT_INJECTION_TEXTS.windFault(windHeldMs)]),
        ...(powerPercent === null ? [] : [FAULT_INJECTION_TEXTS.powerFault(powerPercent)]),
    ];

    return faults.length === 0 ? FAULT_INJECTION_TEXTS.noFaults : faults.join(', ');
}
