import type { InputSignal, Type } from '@angular/core';

import type { SchemeCell, SchemeNode } from '../scheme/scheme';
import type { Port } from '../scheme/symbol-ports';
import type { Answer } from '../topology/reach';

/**
 * `affected`: the element itself is not in trouble, something before it is. It stays grey, so that colour leads to the
 * cause. `unknown`: nobody told the diagram anything about the element; it must never look normal.
 */
export type Condition = 'normal' | 'warning' | 'critical' | 'affected' | 'unknown';

/** What a symbol shows, already in words: the engine and the symbols know no tags and no units. */
export interface NodeState {
    readonly condition: Condition;
    /** Short lines beside the symbol, e.g. a value and a reason. */
    readonly lines: readonly string[];
    /** A filled scale, 0 to 1; `null` when there is nothing to show, which is not the same as 0. */
    readonly level: number | null;
    /** The name and the state in words, for a screen reader (ADR-0016). */
    readonly label: string;
}

export interface LinkState {
    readonly condition: Condition;
    /** Whether something arrives at the link: a dead line is dashed, an unknown one is dotted. */
    readonly reached: Answer;
    /**
     * Whether the link lets it through. "unknown" gets a question mark. "no" gets a cross, or a bar across the line
     * when the condition is `normal`: closed on purpose, not broken.
     */
    readonly passes: Answer;
    /** A short word beside the mark. */
    readonly caption?: string;
    readonly label: string;
}

/** Live states by id, apart from the scheme: a new value moves no line. */
export interface MimicStates {
    readonly nodes: ReadonlyMap<string, NodeState>;
    /** A link without a state is a plain line: it says "connected", nothing more. */
    readonly links?: ReadonlyMap<string, LinkState>;
}

/** What a symbol component must take. Its selector is an attribute on `<g>`; its origin is the place of the node. */
export interface MimicSymbol {
    readonly node: InputSignal<SchemeNode>;
    readonly state: InputSignal<NodeState>;
    /** The room it has. Required of a symbol whose kind has a cell in the scheme. */
    readonly cell?: InputSignal<SchemeCell>;
}

export interface SymbolDefinition {
    readonly component: Type<MimicSymbol>;
    readonly ports: Readonly<Record<string, Port>>;
}

/** The symbols of a diagram by kind of node. */
export type MimicSymbols = Readonly<Record<string, SymbolDefinition>>;

export function portsOf(symbols: MimicSymbols): Readonly<Record<string, SymbolDefinition['ports']>> {
    return Object.fromEntries(Object.entries(symbols).map(([kind, { ports }]) => [kind, ports]));
}
