import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { lastKnownOr, mapLoadable, result } from '../../../core/loadable';
import { StationLayoutStore } from '../../../domain/station-layout';
import { knownTags, TelemetryStore } from '../../../domain/telemetry';
import { dataStatus, Loaded, screenStatus } from '../../../pattern/data-status';
import { telemetryMessage } from '../../../pattern/telemetry';
import { ScreenFrame } from '../../../ui';
import { overviewFeeders } from '../overview-feeders';
import { OVERVIEW_TEXTS } from '../overview.texts';
import { TurbineTile } from '../turbine-tile/turbine-tile.component';

@Component({
    selector: 'hmi-overview-screen',
    imports: [Loaded, ScreenFrame, TurbineTile],
    templateUrl: './overview-screen.template.html',
    styleUrl: './overview-screen.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OverviewScreen {
    protected readonly telemetryStore = inject(TelemetryStore);
    protected readonly layoutStore = inject(StationLayoutStore);

    protected readonly texts = OVERVIEW_TEXTS;

    protected readonly feeders = computed(() => {
        const telemetry = this.telemetryStore.data();
        const layout = mapLoadable(this.layoutStore.layout(), ({ feeders }) =>
            overviewFeeders(feeders, knownTags(telemetry)),
        );

        const feeders = lastKnownOr(layout, null);

        if (feeders === null) {
            return layout;
        }

        return telemetry.state === 'stale' ? { ...telemetry, last: feeders } : result(feeders);
    });

    protected readonly status = screenStatus(
        () => dataStatus(this.feeders(), OVERVIEW_TEXTS.loadingLayout),
        () => telemetryMessage(this.telemetryStore.data()),
        () => dataStatus(this.layoutStore.layout(), OVERVIEW_TEXTS.loadingLayout), // old, while the values are live
    );
}
