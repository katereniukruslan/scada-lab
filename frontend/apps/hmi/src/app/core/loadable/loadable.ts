/**
 * Data from the server together with where they are in their life (ADR-0041). The state is said, never guessed from the
 * data: an empty list is a result, not "nothing came yet".
 */
export type Loadable<TData> =
    | { readonly state: 'loading' }
    | { readonly state: 'error'; readonly error: string }
    | { readonly state: 'result'; readonly value: TData }
    /** The last value, not the present one (ADR-0002). `error`: why, `null` when only the link is missing. */
    | { readonly state: 'stale'; readonly value: TData; readonly error: string | null };

export type LoadState = Loadable<unknown>['state'];

export const LOADING = { state: 'loading' } as const satisfies Loadable<never>;

export function result<TData>(value: TData): Loadable<TData> {
    return { state: 'result', value };
}

/** A failure keeps the value that was there. */
export function afterFailure<TData>(data: Loadable<TData>, error: string): Loadable<TData> {
    switch (data.state) {
        case 'loading':
        case 'error':
            return { state: 'error', error };
        case 'result':
        case 'stale':
            return { state: 'stale', value: data.value, error };
    }
}

/** The link is new or gone: a value is only the last one now, and what failed before may work. */
export function outdated<TData>(data: Loadable<TData>): Loadable<TData> {
    switch (data.state) {
        case 'loading':
        case 'error':
            return LOADING;
        case 'result':
        case 'stale':
            return { state: 'stale', value: data.value, error: null };
    }
}

export function mapLoadable<TData, TResult>(
    data: Loadable<TData>,
    change: (value: TData) => TResult,
): Loadable<TResult> {
    switch (data.state) {
        case 'loading':
        case 'error':
            return data;
        case 'result':
        case 'stale':
            return { ...data, value: change(data.value) };
    }
}

/** For a consumer that says elsewhere why there is no value: `fallback` is its own choice. */
export function valueOr<TData, TFallback>(data: Loadable<TData>, fallback: TFallback): TData | TFallback {
    switch (data.state) {
        case 'loading':
        case 'error':
            return fallback;
        case 'result':
        case 'stale':
            return data.value;
    }
}
