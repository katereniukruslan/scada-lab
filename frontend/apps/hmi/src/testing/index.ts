import type { InputSignalWithTransform, Provider, ProviderToken, Signal, Type } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';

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

    if (!(element instanceof HTMLElement)) {
        throw new Error('The component did not render an element.');
    }

    return element;
}

/** What is no input gets the type `never`: nothing can be given for it. */
type Inputs<TComponent> = {
    readonly [K in keyof TComponent]?: TComponent[K] extends InputSignalWithTransform<infer TRead, infer TWritten>
        ? [TRead, TWritten][1]
        : never;
};

/** `setInput` takes any name and any value; this checks both, and waits for the screen, also after a `change`. */
export async function renderComponent<TComponent>(type: Type<TComponent>, inputs: NoInfer<Inputs<TComponent>>) {
    const fixture = TestBed.createComponent(type);

    const change = async (changes: NoInfer<Inputs<TComponent>>): Promise<void> => {
        for (const [name, value] of Object.entries(changes)) {
            fixture.componentRef.setInput(name, value);
        }

        await fixture.whenStable();
    };

    await change(inputs);

    return { fixture, element: hostElement(fixture), change };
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
