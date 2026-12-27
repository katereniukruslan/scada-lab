import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { mapLoadable } from '../../../core/loadable';
import { StationLayoutStore } from '../../../domain/station-layout';
import { knownTags, TelemetryStore } from '../../../domain/telemetry';
import { telemetryStatus } from '../../../pattern/telemetry';
import { EmptyState, ScreenFrame } from '../../../ui';
import { overviewFeeders } from '../overview-feeders';
import { OVERVIEW_TEXTS } from '../overview.texts';
import { TurbineTile } from '../turbine-tile/turbine-tile.component';

@Component({
    selector: 'hmi-overview-screen',
    imports: [EmptyState, ScreenFrame, TurbineTile],
    templateUrl: './overview-screen.template.html',
    styleUrl: './overview-screen.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OverviewScreen {
    protected readonly telemetryStore = inject(TelemetryStore);
    protected readonly layoutStore = inject(StationLayoutStore);

    protected readonly texts = OVERVIEW_TEXTS;

    protected readonly status = telemetryStatus();
    protected readonly feeders = computed(() =>
        mapLoadable(this.layoutStore.layout(), ({ feeders }) =>
            overviewFeeders(feeders, knownTags(this.telemetryStore.data())),
        ),
    );
}
