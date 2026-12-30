import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { LabStore } from '../../../domain/lab';
import { TelemetryStore } from '../../../domain/telemetry';
import { ScreenFrame } from '../../../pattern/screen-frame';
import { telemetryMessage } from '../../../pattern/telemetry';
import { FarmDiagram } from '../farm-diagram/farm-diagram.component';
import { FAULT_INJECTION_TEXTS } from '../fault-injection.texts';
import { FaultPanel } from '../fault-panel/fault-panel.component';

@Component({
    selector: 'hmi-fault-injection-screen',
    imports: [FarmDiagram, FaultPanel, ScreenFrame],
    templateUrl: './fault-injection-screen.template.html',
    styleUrl: './fault-injection-screen.style.css',
    providers: [LabStore],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FaultInjectionScreen {
    protected readonly telemetry = inject(TelemetryStore);

    protected readonly texts = FAULT_INJECTION_TEXTS;

    protected readonly message = computed(() => telemetryMessage(this.telemetry.data()));
    protected readonly selected = signal<string | null>(null);
}
