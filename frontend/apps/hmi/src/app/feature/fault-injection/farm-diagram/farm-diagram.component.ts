import { DecimalPipe } from '@angular/common';
import { Component, computed, input, model } from '@angular/core';

import { Mimic } from '@scadalab/mimic';

import type { Loadable } from '../../../core/loadable';
import { lastKnownTags, type TagSnapshot } from '../../../domain/telemetry';
import { FARM_DIAGRAM_TEXTS } from './farm-diagram.texts';
import { farmStatuses, MISSING_TEXTS } from './farm-statuses';
import { FARM_SYMBOLS } from './farm-symbols';
import { FARM_SCHEME, FARM_TURBINES } from './farm.scheme';
import { farmOutput, turbineViews } from './turbine-view';

const TURBINE_IDS: ReadonlySet<string> = new Set(FARM_TURBINES.map((turbine) => turbine.id));

@Component({
    selector: 'hmi-farm-diagram',
    imports: [DecimalPipe, Mimic],
    templateUrl: './farm-diagram.template.html',
    styleUrl: './farm-diagram.style.css',
})
export class FarmDiagram {
    protected readonly texts = FARM_DIAGRAM_TEXTS;
    protected readonly scheme = FARM_SCHEME;
    protected readonly symbols = FARM_SYMBOLS;
    protected readonly turbineIds = TURBINE_IDS;

    public readonly telemetry = input.required<Loadable<TagSnapshot>>();
    public readonly selected = model<string | null>(null);

    private readonly turbines = computed(() => turbineViews(FARM_TURBINES, lastKnownTags(this.telemetry())));
    protected readonly output = computed(() => farmOutput(this.turbines()));
    protected readonly missing = computed(() => MISSING_TEXTS[this.telemetry().state].text);
    protected readonly statuses = computed(() => farmStatuses(this.turbines(), this.telemetry().state));
}
