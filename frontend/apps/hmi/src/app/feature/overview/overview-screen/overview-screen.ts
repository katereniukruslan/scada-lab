import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { TagStore } from '../../../domain/telemetry';
import { TELEMETRY_TEXTS } from '../../../pattern/telemetry';
import { EmptyState, ErrorMessage, Loading, StatusText } from '../../../ui';
import { OVERVIEW_TEXTS } from '../overview-texts';
import { overviewTurbines } from '../overview-turbines';
import { TurbineTile } from '../turbine-tile/turbine-tile';

@Component({
    selector: 'hmi-overview-screen',
    imports: [Loading, ErrorMessage, EmptyState, StatusText, TurbineTile],
    templateUrl: './overview-screen.html',
    styleUrl: './overview-screen.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OverviewScreen {
    protected readonly store = inject(TagStore);

    protected readonly texts = OVERVIEW_TEXTS;
    protected readonly telemetryTexts = TELEMETRY_TEXTS;

    protected readonly turbines = computed(() => overviewTurbines(this.store.tags()));
}
