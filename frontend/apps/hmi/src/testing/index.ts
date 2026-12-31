import type { Provider, ProviderToken, Signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';

/** NgRx splits the signal of a union into a union of signals; a test gives one signal of the union. */
type Fake<TService> = {
    readonly [K in keyof TService]?: TService[K] extends Signal<infer TValue> ? Signal<TValue> : TService[K];
};

/** The part of a service a test needs. `useValue` takes anything; this checks the names and the types. */
export function provideFake<TService>(token: ProviderToken<TService>, fake: NoInfer<Fake<TService>>): Provider {
    return { provide: token, useValue: fake };
}

export function hostElement(fixture: ComponentFixture<unknown>): HTMLElement {
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) throw new Error('The component did not render an element.');

    return element;
}

/** Finds elements by `data-testid`. */
export function elements(host: HTMLElement) {
    function all(id: string): readonly HTMLElement[] {
        return [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)];
    }

    function get(id: string): HTMLElement;
    function get<TElement extends HTMLElement>(id: string, type: new () => TElement): TElement;

    function get(id: string, type: new () => HTMLElement = HTMLElement): HTMLElement {
        const [element, another] = all(id);

        if (another !== undefined) throw new Error(`More than one element "${id}".`);
        if (!(element instanceof type)) throw new Error(`No ${type.name} "${id}".`);

        return element;
    }

    return {
        all,
        get,
        has: (id: string): boolean => all(id).length > 0,
        text: (id: string): string => get(id).textContent.trim(),
    };
}
