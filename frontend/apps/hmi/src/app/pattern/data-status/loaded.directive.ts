import {
    computed,
    createComponent,
    Directive,
    effect,
    EnvironmentInjector,
    inject,
    input,
    inputBinding,
    Renderer2,
    TemplateRef,
    untracked,
    ViewContainerRef,
    type EmbeddedViewRef,
} from '@angular/core';

import { WaitingPlaces, type Loadable } from '../../core/loadable';
import { EmptyState } from '../../ui';
import { LoadPlaceholder, type MissingState } from './load-placeholder.component';
import { RowsPlaceholder } from './rows-placeholder.component';

interface LoadedContext<TData> {
    $implicit: TData;
}

/**
 * Draws the element only with a value in it: `*hmiLoaded="alarms(); empty: texts.none; let list"`. A stale value is
 * marked here, so that no screen can forget it (ADR-0002). Why there is no value is said by `dataMessage`.
 *
 * On a `<tbody>` the head of the table stays, and what is said in place of the rows is a row (ADR-0037).
 */
@Directive({ selector: '[hmiLoaded]' })
export class Loaded<TData> {
    private readonly template = inject<TemplateRef<LoadedContext<TData>>>(TemplateRef);
    private readonly container = inject(ViewContainerRef);
    private readonly renderer = inject(Renderer2);
    private readonly environment = inject(EnvironmentInjector);
    private readonly places = inject(WaitingPlaces);

    public readonly hmiLoaded = input.required<Loadable<TData>>();
    /** In place of an empty list. Without it the element is drawn and says it itself. */
    public readonly hmiLoadedEmpty = input<string>();

    private readonly isWaiting = computed(() => this.hmiLoaded().state === 'loading');

    private view: EmbeddedViewRef<LoadedContext<TData>> | null = null;
    private placeholder: { readonly state: MissingState | 'empty'; readonly message: string } | null = null;

    public constructor() {
        effect((onCleanup) => {
            if (this.isWaiting()) onCleanup(this.places.begin());
        });

        effect(() => {
            const data = this.hmiLoaded();
            const empty = this.hmiLoadedEmpty();

            untracked(() => {
                this.show(data, empty);
            });
        });
    }

    /** For the compiler: the type of `let list`. */
    public static ngTemplateContextGuard<TData>(
        directive: Loaded<TData>,
        context: unknown,
    ): context is LoadedContext<TData>;
    public static ngTemplateContextGuard(): boolean {
        return true;
    }

    private show(data: Loadable<TData>, empty: string | undefined): void {
        switch (data.state) {
            case 'loading':
            case 'error':
                this.replace(data.state);
                break;
            case 'result':
                if (empty !== undefined && isEmptyList(data.value)) this.replace('empty', empty);
                else this.draw(data.value, data.state);
                break;
            case 'stale':
                // An old empty list is not "there are none": only a live one says that.
                if (empty !== undefined && isEmptyList(data.last)) this.replace('error');
                else this.draw(data.last, data.state);
        }
    }

    /** The same one is not made again with every update: a screen reader would read it again. */
    private replace(state: MissingState | 'empty', message = ''): void {
        if (this.placeholder?.state === state && this.placeholder.message === message) return;
        this.clear();
        this.placeholder = { state, message };
        const anchor: unknown = this.container.element.nativeElement;
        const table = anchor instanceof Node ? anchor.parentElement : null;

        if (table instanceof HTMLTableElement) {
            const columns = table.tHead?.rows[0]?.cells.length ?? 1;
            const rows = createComponent(RowsPlaceholder, {
                environmentInjector: this.environment,
                hostElement: table.ownerDocument.createElement('tbody'),
                bindings: [
                    inputBinding('state', () => state),
                    inputBinding('message', () => message),
                    inputBinding('columns', () => columns),
                ],
            });
            this.container.insert(rows.hostView);
        } else if (state === 'empty') {
            this.container.createComponent(EmptyState, { bindings: [inputBinding('message', () => message)] });
        } else {
            this.container.createComponent(LoadPlaceholder, { bindings: [inputBinding('state', () => state)] });
        }
    }

    /** The view stays from one value to the next: the keyboard focus may be in it. */
    private draw(value: TData, state: 'result' | 'stale'): void {
        if (this.view === null) {
            this.clear();
            this.view = this.container.createEmbeddedView(this.template, { $implicit: value });
        } else {
            this.view.context.$implicit = value;
            this.view.markForCheck();
        }

        for (const node of this.view.rootNodes) {
            if (!(node instanceof Element)) throw new Error('*hmiLoaded needs an element to mark as stale.');

            if (state === 'stale') this.renderer.addClass(node, 'hmi-stale');
            else this.renderer.removeClass(node, 'hmi-stale');
        }
    }

    private clear(): void {
        this.container.clear();
        this.view = null;
        this.placeholder = null;
    }
}

function isEmptyList(value: unknown): boolean {
    return Array.isArray(value) && value.length === 0;
}
