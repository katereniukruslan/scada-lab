export type ParseResult<TValue> =
    { readonly ok: true; readonly value: TValue } | { readonly ok: false; readonly error: string };

interface Issue {
    readonly path: readonly PropertyKey[];
    readonly message: string;
}

/** One line for the log out of what a schema found; the shape of an issue is all that is known of the library here. */
export function describeIssues(issues: readonly Issue[]): string {
    return issues
        .map(({ path, message }) => `${path.length > 0 ? path.map(String).join('.') : '(message)'}: ${message}`)
        .join('; ');
}
