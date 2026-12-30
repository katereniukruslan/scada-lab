export type ParseResult<TValue> =
    { readonly ok: true; readonly value: TValue } | { readonly ok: false; readonly error: string };

interface Issue {
    readonly path: readonly PropertyKey[];
    readonly message: string;
}

export function describeIssues(issues: readonly Issue[]): string {
    return issues
        .map(({ path, message }) => `${path.length > 0 ? path.map(String).join('.') : '(message)'}: ${message}`)
        .join('; ');
}
