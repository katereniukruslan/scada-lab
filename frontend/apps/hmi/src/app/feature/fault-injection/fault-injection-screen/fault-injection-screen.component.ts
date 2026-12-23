import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { LabStore } from '../../../domain/lab';
import { TagStore } from '../../../domain/telemetry';
import { FarmDiagram } from '../../../pattern/mimic';
import { TelemetryFrame } from '../../../pattern/telemetry';
import { FAULT_INJECTION_TEXTS } from '../fault-injection.texts';
import { FaultPanel } from '../fault-panel/fault-panel.component';

@Component({
    selector: 'hmi-fault-injection-screen',
    imports: [FarmDiagram, FaultPanel, TelemetryFrame],
    templateUrl: './fault-injection-screen.template.html',
    styleUrl: './fault-injection-screen.style.css',
    providers: [LabStore],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FaultInjectionScreen {
    protected readonly telemetry = inject(TagStore);

    protected readonly texts = FAULT_INJECTION_TEXTS;

    protected readonly selected = signal<string | null>(null);
}
