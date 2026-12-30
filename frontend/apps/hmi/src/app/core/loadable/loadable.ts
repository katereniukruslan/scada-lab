/** `last` and not `value`: whoever reads an old value has to write so, or it does not compile (LIVE-1). */
export type Loadable<TData> =
    | { readonly state: 'loading' }
    | { readonly state: 'error'; readonly error: string }
    | { readonly state: 'result'; readonly value: TData }
    | { readonly state: 'stale'; readonly last: TData; readonly error: string | null };

export type LoadState = Loadable<unknown>['state'];

const loading = { state: 'loading' } as const satisfies Loadable<never>;

function result<TData>(value: TData): Loadable<TData> {
    return { state: 'result', value };
}

function afterFailure<TData>(data: Loadable<TData>, error: string): Loadable<TData> {
    switch (data.state) {
        case 'loading':
        case 'error':
            return { state: 'error', error };
        case 'result':
            return { state: 'stale', last: data.value, error };
        case 'stale':
            return { ...data, error };
    }
}

function toStale<TData>(data: Loadable<TData>): Loadable<TData> {
    switch (data.state) {
        case 'loading':
        case 'error':
            return loading;
        case 'result':
            return { state: 'stale', last: data.value, error: null };
        case 'stale':
            return { ...data, error: null };
    }
}

function map<TData, TResult>(data: Loadable<TData>, change: (value: TData) => TResult): Loadable<TResult> {
    switch (data.state) {
        case 'loading':
        case 'error':
            return data;
        case 'result':
            return result(change(data.value));
        case 'stale':
            return { ...data, last: change(data.last) };
    }
}

function lastKnownOr<TData, TFallback>(data: Loadable<TData>, fallback: TFallback): TData | TFallback {
    switch (data.state) {
        case 'loading':
        case 'error':
            return fallback;
        case 'result':
            return data.value;
        case 'stale':
            return data.last;
    }
}

export const Loadable = {
    loading,
    result,
    toStale,
    afterFailure,
    map,
    lastKnownOr,
};
