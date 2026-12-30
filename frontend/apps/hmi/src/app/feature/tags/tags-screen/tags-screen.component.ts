import { Component, computed, inject } from '@angular/core';

import { TelemetryStore } from '../../../domain/telemetry';
import { ScreenFrame } from '../../../pattern/screen-frame';
import { telemetryNotice } from '../../../pattern/telemetry';
import { TagTable } from '../tag-table/tag-table.component';

@Component({
    selector: 'hmi-tags-screen',
    imports: [ScreenFrame, TagTable],
    templateUrl: './tags-screen.template.html',
})
export class TagsScreen {
    protected readonly store = inject(TelemetryStore);

    protected readonly notice = computed(() => telemetryNotice(this.store.data()));
}
