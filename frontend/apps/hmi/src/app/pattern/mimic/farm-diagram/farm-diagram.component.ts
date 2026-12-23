import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

import { Mimic } from '@scadalab/mimic';

import type { TagValue } from '../../../domain/telemetry';
import { FARM_DIAGRAM_TEXTS } from '../farm-diagram.texts';
import { farmStates } from '../farm-states';
import { FARM_SYMBOLS } from '../farm-symbols';
import { FARM_SCHEME, FARM_TURBINES } from '../farm.scheme';
import { farmOutput, turbineViews } from '../turbine-view';

const TURBINE_IDS: ReadonlySet<string> = new Set(FARM_TURBINES.map((turbine) => turbine.id));
const NOTHING: ReadonlySet<string> = new Set();

/** The wind farm as the SCADA sees it. It can only select a turbine: what a person may do with it is up to the screen. */
@Component({
    selector: 'hmi-farm-diagram',
    imports: [DecimalPipe, Mimic],
    templateUrl: './farm-diagram.template.html',
    styleUrl: './farm-diagram.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FarmDiagram {
    protected readonly texts = FARM_DIAGRAM_TEXTS;
    protected readonly scheme = FARM_SCHEME;
    protected readonly symbols = FARM_SYMBOLS;

    public readonly tags = input.required<readonly TagValue[]>();
    /** No snapshot yet: the diagram stands, the values are on their way. */
    public readonly waiting = input(false);
    /** Whether turbines can be selected. */
    public readonly selectable = input(false);
    public readonly selected = model<string | null>(null);

    private readonly turbines = computed(() => turbineViews(FARM_TURBINES, this.tags()));
    protected readonly selectableIds = computed(() => (this.selectable() ? TURBINE_IDS : NOTHING));
    protected readonly output = computed(() => farmOutput(this.turbines()));
    protected readonly missing = computed(() =>
        this.waiting() ? FARM_DIAGRAM_TEXTS.waiting : FARM_DIAGRAM_TEXTS.noData,
    );
    protected readonly states = computed(() => farmStates(this.turbines(), this.waiting()));
}
