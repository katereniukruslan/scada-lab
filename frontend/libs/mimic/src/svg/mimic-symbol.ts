import type { InputSignal, Type } from '@angular/core';

import type { SchemeCell, SchemeNode } from '../scheme/scheme';
import type { Port } from '../scheme/symbol-ports';
import type { NodeStatus } from './mimic-status';

export interface MimicSymbol {
    readonly node: InputSignal<SchemeNode>;
    readonly status: InputSignal<NodeStatus>;
    readonly cell?: InputSignal<SchemeCell>;
}

export interface SymbolDefinition {
    readonly component: Type<MimicSymbol>;
    readonly ports: Readonly<Record<string, Port>>;
}

export type MimicSymbols = Readonly<Record<string, SymbolDefinition>>;

export function portsOf(symbols: MimicSymbols): Readonly<Record<string, SymbolDefinition['ports']>> {
    return Object.fromEntries(Object.entries(symbols).map(([kind, { ports }]) => [kind, ports]));
}
