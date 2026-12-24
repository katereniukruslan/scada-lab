import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { MimicSymbol, NodeStatus, SchemeCell, SchemeNode } from '@scadalab/mimic';

const BAR_WIDTH = 90;
const BAR_LEFT = -BAR_WIDTH / 2;

/** A part of the bar, 0 to 1. A transform, not `x` and `width`: every browser moves it smoothly. */
function part(from: number, to: number): string {
    return `translateX(${String(BAR_LEFT + from * BAR_WIDTH)}px) scaleX(${String((to - from) * BAR_WIDTH)})`;
}

@Component({
    selector: 'g[hmi-turbine-symbol]',
    template: `
        <svg:line class="shape" x1="0" y1="0" x2="0" y2="24" />
        <svg:circle class="shape body" cx="0" cy="48" r="24" />
        <svg:path class="shape" d="M0 48 L0 31 M0 48 L14.7 56.5 M0 48 L-14.7 56.5" />
        @for (zone of zones(); track zone.kind) {
            <svg:rect
                class="zone"
                y="82"
                height="10"
                width="1"
                [attr.data-kind]="zone.kind"
                [style.transform]="zone.place"
            />
        }
        <svg:rect class="load" y="82" height="10" width="1" [style.transform]="filled()" />
        @for (zone of above(); track zone.kind) {
            <svg:rect
                class="above"
                y="82"
                height="10"
                width="1"
                [attr.data-kind]="zone.kind"
                [class.active]="zone.active"
                [style.transform]="zone.place"
            />
        }
        <svg:rect class="scale" y="82" height="10" [attr.x]="left" [attr.width]="width" />
        <svg:text class="name" y="114">{{ node().id }}</svg:text>
        <svg:text class="value" y="131">{{ status().lines[0] }}</svg:text>
        <svg:text class="mark" y="146" [attr.data-level]="deviation()">{{ status().lines[1] }}</svg:text>
    `,
    styleUrl: './symbol.style.css',
    styles: `
        .scale {
            fill: none;
            stroke: var(--hmi-color-control-border);
        }

        .load,
        .zone {
            transition: transform 400ms ease-out; /* shorter than the poll period of 1 s: it always arrives */
        }

        @media (prefers-reduced-motion: reduce) {
            .load,
            .zone {
                transition: none;
            }
        }

        .load {
            fill: var(--hmi-color-text-secondary);
        }

        .zone {
            fill: var(--hmi-color-zone-idle);
            fill-opacity: 0.6;
        }

        .zone[data-kind='normal'] {
            fill: var(--hmi-color-zone-normal);
            fill-opacity: 1;
        }

        .above {
            fill-opacity: 0.45; /* always there, but pale: full colour is for a deviation (ADR-0008) */
        }

        .above.active {
            fill-opacity: 1;
        }

        .above[data-kind='warning'] {
            fill: var(--hmi-color-alarm-warning);
        }

        .above[data-kind='critical'] {
            fill: var(--hmi-color-alarm-critical);
        }

        .name,
        .value {
            font-size: 14px;
            fill: var(--hmi-color-text-primary);
        }

        .name {
            font-weight: var(--hmi-font-weight-strong);
        }

        .value {
            font-variant-numeric: tabular-nums;
        }

        .mark {
            font-size: 12px;
            fill: var(--hmi-color-text-primary);
        }

        .mark[data-level='warning'] {
            fill: var(--hmi-color-alarm-warning-text);
        }

        .mark[data-level='critical'] {
            fill: var(--hmi-color-alarm-critical-text);
        }

        :host([data-condition='critical']) .body,
        :host([data-condition='unknown']) .body,
        :host([data-condition='warning']) .body {
            stroke-dasharray: 5 4;
        }

        :host([data-condition='critical']) .body {
            stroke: var(--hmi-color-quality-unreliable);
        }

        :host([data-condition='warning']) .body {
            stroke: var(--hmi-color-quality-questionable);
        }

        :host([data-condition='critical']) .mark {
            fill: var(--hmi-color-quality-unreliable);
        }

        :host([data-condition='warning']) .mark {
            fill: var(--hmi-color-quality-questionable);
        }

        :host([data-condition='critical']) .value,
        :host([data-condition='unknown']) .value {
            fill: var(--hmi-color-text-secondary);
        }
    `,
    host: {
        '[attr.data-condition]': 'status().condition',
        '[attr.transform]': 'fromTop()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TurbineSymbol implements MimicSymbol {
    protected readonly left = BAR_LEFT;
    protected readonly width = BAR_WIDTH;

    public readonly node = input.required<SchemeNode>();
    public readonly status = input.required<NodeStatus>();
    public readonly cell = input.required<SchemeCell>();

    protected readonly filled = computed(() => part(0, this.status().level ?? 0));
    /** Behind the load: what is left of them to its right is the power that is missing. */
    protected readonly zones = computed(() =>
        this.placed().filter(({ kind }) => kind === 'below' || kind === 'normal'),
    );
    /** In front of the load, so it does not cover their colour. */
    protected readonly above = computed(() =>
        this.placed().filter(({ kind }) => kind === 'warning' || kind === 'critical'),
    );
    protected readonly deviation = computed(() => this.above().findLast(({ active }) => active)?.kind);

    private readonly placed = computed(() =>
        (this.status().zones ?? []).map(({ kind, from, to, active = false }) => ({
            kind,
            active,
            place: part(from, to),
        })),
    );
    protected readonly fromTop = computed(() => `translate(0 ${String(-this.cell().height / 2)})`);
}
