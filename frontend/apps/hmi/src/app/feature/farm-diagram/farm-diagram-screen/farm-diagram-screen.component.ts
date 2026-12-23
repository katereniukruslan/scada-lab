import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { TagStore } from '../../../domain/telemetry';
import { FarmDiagram } from '../../../pattern/mimic';
import { TelemetryFrame } from '../../../pattern/telemetry';

@Component({
    selector: 'hmi-farm-diagram-screen',
    imports: [FarmDiagram, TelemetryFrame],
    templateUrl: './farm-diagram-screen.template.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FarmDiagramScreen {
    protected readonly store = inject(TagStore);
}
