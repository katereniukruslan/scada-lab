export type Loadable<TData> =
    | { readonly state: 'loading' }
    | { readonly state: 'error'; readonly error: string }
    | { readonly state: 'result'; readonly value: TData }
    | { readonly state: 'stale'; readonly value: TData; readonly error: string | null };

export type LoadState = Loadable<unknown>['state'];

export type Available<TData> = Extract<Loadable<TData>, { readonly value: TData }>;

export const LOADING = { state: 'loading' } as const satisfies Loadable<never>;

export function result<TData>(value: TData): Loadable<TData> {
    return { state: 'result', value };
}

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
