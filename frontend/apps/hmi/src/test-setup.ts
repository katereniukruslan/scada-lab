// Angular reports runtime problems only through the console: NG0100 (a value changed after it was checked), NG0956
// (a @for track that re-creates every row), NG04002 (a failed navigation)... Vitest does not print the console when its
// output is not a terminal (CI, an agent), so such a report would pass unseen. Here it fails the test instead.
// Idea from a reference project (ideas only, no code; AGENTS.md, third-party material).
import { afterEach, vi } from 'vitest';

// jsdom has no layout, so no element has a size and nobody is told of one.
vi.stubGlobal(
    'ResizeObserver',
    class {
        public readonly observe = vi.fn();
        public readonly unobserve = vi.fn();
        public readonly disconnect = vi.fn();
    },
);

const ANGULAR_CODE = /\bNG0\d{3,4}\b/;
let reports: string[] = [];

for (const method of ['warn', 'error'] as const) {
    const original = console[method].bind(console);
    console[method] = (...args: unknown[]): void => {
        const text = args.map((arg) => (arg instanceof Error ? arg.message : String(arg))).join(' ');

        if (ANGULAR_CODE.test(text)) {
            reports.push(text);
        }
        original(...args);
    };
}

afterEach(() => {
    const found = reports;
    reports = [];
    if (found.length > 0) {
        throw new Error(`Angular reported a runtime problem:\n${found.join('\n')}`);
    }
});
