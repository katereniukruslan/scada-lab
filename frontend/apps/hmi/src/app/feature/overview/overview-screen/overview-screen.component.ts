import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { TagStore } from '../../../domain/telemetry';
import { TelemetryFrame } from '../../../pattern/telemetry';
import { EmptyState } from '../../../ui';
import { overviewTurbines } from '../overview-turbines';
import { OVERVIEW_TEXTS } from '../overview.texts';
import { TurbineTile } from '../turbine-tile/turbine-tile.component';

@Component({
    selector: 'hmi-overview-screen',
    imports: [EmptyState, TelemetryFrame, TurbineTile],
    templateUrl: './overview-screen.template.html',
    styleUrl: './overview-screen.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OverviewScreen {
    protected readonly store = inject(TagStore);

    protected readonly texts = OVERVIEW_TEXTS;

    protected readonly turbines = computed(() => overviewTurbines(this.store.tags()));
}
