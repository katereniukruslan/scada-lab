import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { lastKnownOr, mapLoadable, result } from '../../../core/loadable';
import { PlantStructureStore } from '../../../domain/plant-structure';
import { lastKnownTags, TelemetryStore } from '../../../domain/telemetry';
import { loadableMessage, Loaded } from '../../../pattern/loadable';
import { ScreenFrame } from '../../../pattern/screen-frame';
import { telemetryMessage } from '../../../pattern/telemetry';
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
    protected readonly structureStore = inject(PlantStructureStore);

    protected readonly texts = OVERVIEW_TEXTS;

    protected readonly feeders = computed(() => {
        const telemetry = this.telemetryStore.data();
        const structure = mapLoadable(this.structureStore.structure(), ({ feeders }) =>
            overviewFeeders(feeders, lastKnownTags(telemetry)),
        );

        const feeders = lastKnownOr(structure, null);

        if (feeders === null) {
            return structure;
        }

        return telemetry.state === 'stale' ? { ...telemetry, last: feeders } : result(feeders);
    });

    protected readonly message = computed(
        () =>
            loadableMessage(this.feeders(), OVERVIEW_TEXTS.loadingStructure) ??
            telemetryMessage(this.telemetryStore.data()) ??
            loadableMessage(this.structureStore.structure(), OVERVIEW_TEXTS.loadingStructure), // old, while the values are live
    );
}
