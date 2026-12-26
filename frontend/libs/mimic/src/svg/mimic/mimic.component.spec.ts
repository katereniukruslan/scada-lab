import { TestKey, type ComponentHarness } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { Scheme, SchemeCell, SchemeNode } from '../../scheme/scheme';
import type { LinkStatus, NodeStatus } from '../mimic-status';
import type { MimicSymbols } from '../mimic-symbol';
import { Mimic } from './mimic.component';
import { MimicHarness } from './mimic.harness';

@Component({
    selector: 'hmi-test-box',
    template: '<svg:text>{{ node().id }}: {{ status().lines.join() }}</svg:text>',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestBox {
    public readonly node = input.required<SchemeNode>();
    public readonly status = input.required<NodeStatus>();
    public readonly cell = input.required<SchemeCell>();
}

const SYMBOLS: MimicSymbols = {
    box: { component: TestBox, ports: { right: { x: 10, y: 0 }, left: { x: -10, y: 0 } } },
};

const SCHEME: Scheme = {
    size: { width: 300, height: 100 },
    cells: { box: { width: 60, height: 40 } },
    nodes: [
        { id: 'a', kind: 'box', x: 50, y: 50 },
        { id: 'b', kind: 'box', x: 250, y: 50 },
    ],
    links: [{ id: 'ab', from: { node: 'a', port: 'right' }, to: { node: 'b', port: 'left' } }],
};

function node(label: string, ...lines: readonly string[]): NodeStatus {
    return { condition: 'normal', lines, level: null, label };
}

function link(changes: Partial<LinkStatus>): ReadonlyMap<string, LinkStatus> {
    return new Map([['ab', { condition: 'normal', reached: 'yes', passes: 'yes', label: 'cable', ...changes }]]);
}

async function render(inputs: Readonly<Record<string, unknown>> = {}) {
    const fixture = TestBed.createComponent(Mimic);
    const set = (values: Readonly<Record<string, unknown>>) => {
        for (const [name, value] of Object.entries(values)) fixture.componentRef.setInput(name, value);
    };
    set({ scheme: SCHEME, symbols: SYMBOLS, label: 'Test diagram', statuses: { nodes: new Map() }, ...inputs });
    await fixture.whenStable();
    const mimic = await TestbedHarnessEnvironment.harnessForFixture(fixture, MimicHarness);

    return { mimic, set, selected: () => fixture.componentInstance.selected() };
}

/** The element itself, for what a harness does not show: its identity, and whether it stopped the browser. */
async function elementOf(harness: ComponentHarness): Promise<Element> {
    return TestbedHarnessEnvironment.getNativeElement(await harness.host());
}

describe('Mimic', () => {
    it('draws every symbol as SVG at its place: an HTML element inside an SVG would be invisible', async () => {
        const { mimic } = await render({ statuses: { nodes: new Map([['a', node('A, 5 kW', '5 kW')]]) } });
        const a = await mimic.getNode('a');
        const symbol = (await elementOf(a)).querySelector('hmi-test-box');

        expect(symbol?.namespaceURI).toBe('http://www.w3.org/2000/svg');
        expect(symbol?.querySelector('text')).toBeInstanceOf(SVGElement);
        expect(await a.getText()).toBe('a: 5 kW');
        expect(await a.getPlace()).toBe('translate(50 50)');
        expect(await a.getLabel()).toBe('A, 5 kW');
    });

    it('says "unknown" for a node nobody gave a status', async () => {
        const { mimic } = await render();

        expect(await (await mimic.getNode('b')).getLabel()).toBe('b, state unknown');
    });

    it('joins the ports by a plain line when the link has no status', async () => {
        const { mimic } = await render();
        const cable = await mimic.getLink('ab');

        expect(await cable.getPoints()).toBe('60,50 240,50');
        expect(await cable.getReached()).toBeNull();
    });

    it('marks a link that lets nothing through apart from one nobody knows about', async () => {
        const { mimic, set } = await render({
            statuses: { nodes: new Map(), links: link({ passes: 'no', condition: 'critical' }) },
        });
        const cable = await mimic.getLink('ab');

        expect(await cable.getMark()).toBe('broken');
        expect(await cable.getMarkPlace()).toBe('translate(150 50)');

        set({ statuses: { nodes: new Map(), links: link({ passes: 'unknown', reached: 'unknown' }) } });

        expect(await cable.getMark()).toBe('unknown');
        expect(await cable.getReached()).toBe('unknown');
    });

    it('draws a link opened on purpose with a bar and its word, not as broken', async () => {
        const { mimic } = await render({
            statuses: { nodes: new Map(), links: link({ passes: 'no', caption: 'standby' }) },
        });
        const cable = await mimic.getLink('ab');

        expect(await cable.getMark()).toBe('open');
        expect(await cable.getText()).toContain('standby');
    });

    it('keeps the element of a symbol when only its status changes', async () => {
        const { mimic, set } = await render({ statuses: { nodes: new Map([['a', node('A', '5 kW')]]) } });
        const a = await mimic.getNode('a');
        const before = (await elementOf(a)).querySelector('hmi-test-box');

        set({ statuses: { nodes: new Map([['a', node('A', '6 kW')]]) } });

        expect(await a.getText()).toBe('a: 6 kW');
        expect((await elementOf(await mimic.getNode('a'))).querySelector('hmi-test-box')).toBe(before);
    });

    it('selects nothing unless the screen allows it', async () => {
        const { mimic, selected } = await render();
        const a = await mimic.getNode('a');

        await a.click();

        expect(await a.isSelectable()).toBe(false);
        expect(await a.isTabStop()).toBe(false);
        expect(selected()).toBeNull();
    });

    it('selects by click, and takes it back by a second one', async () => {
        const { mimic, selected } = await render({ selectable: new Set(['a']) });
        const a = await mimic.getNode('a');

        await a.click();
        expect(selected()).toBe('a');
        expect(await a.isSelected()).toBe(true);

        await a.click();
        expect(selected()).toBeNull();
        expect(await a.isSelected()).toBe(false);
    });

    it('centres the frame on the node, whatever the symbol draws', async () => {
        const { mimic } = await render({ selectable: new Set(['a']) });

        expect(await (await mimic.getNode('a')).getFrame()).toEqual(['-22', '-12', '44', '24']);
    });

    it('steps back while a node is selected; a click beside the nodes takes the selection back', async () => {
        const { mimic, selected } = await render({ selectable: new Set(['a']), selected: 'a' });
        expect(await mimic.isDimmed()).toBe(true);

        await mimic.clickBesideNodes();

        expect(selected()).toBeNull();
        expect(await mimic.isDimmed()).toBe(false);
    });

    it('is one Tab stop: arrows move the focus, Enter selects, Escape clears', async () => {
        const { mimic, selected } = await render({ selectable: new Set(['a', 'b']) });
        const [a, b] = [await mimic.getNode('a'), await mimic.getNode('b')];
        expect([await a.isTabStop(), await b.isTabStop()]).toEqual([true, false]);

        await a.press(TestKey.RIGHT_ARROW);
        expect(await b.isFocused()).toBe(true);
        expect([await a.isTabStop(), await b.isTabStop()]).toEqual([false, true]);
        expect(selected()).toBeNull();

        await b.press(TestKey.ENTER);
        expect(selected()).toBe('b');

        await b.press(TestKey.ESCAPE);
        expect(selected()).toBeNull();
    });

    it('leaves the shortcuts of the browser alone', async () => {
        const { mimic, selected } = await render({ selectable: new Set(['a', 'b']) });
        const b = await mimic.getNode('b');

        await b.press(TestKey.LEFT_ARROW, { alt: true });
        await b.press(TestKey.ENTER, { control: true });

        expect(await b.isFocused()).toBe(true);
        expect(selected()).toBeNull();
    });

    it('keeps the page from scrolling, and does not flicker while a key is held down', async () => {
        const { mimic, selected } = await render({ selectable: new Set(['a', 'b']) });
        const element = await elementOf(await mimic.getNode('b'));
        const isStopped = (init: KeyboardEventInit) =>
            !element.dispatchEvent(new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true }));

        expect(isStopped({ key: 'ArrowLeft' })).toBe(true);
        expect(isStopped({ key: 'ArrowLeft', altKey: true })).toBe(false);
        expect(isStopped({ key: 'Tab' })).toBe(false);

        expect(isStopped({ key: ' ' })).toBe(true);
        expect(isStopped({ key: ' ', repeat: true })).toBe(true);
        expect(selected()).toBe('b');
    });

    it('takes the focus itself only when there is no node to stop at', async () => {
        const { mimic, set } = await render();
        expect(await mimic.isTabStop()).toBe(true);

        set({ selectable: new Set(['a']) });

        expect(await mimic.isTabStop()).toBe(false);
    });

    it('does not step back for a selected node it does not have', async () => {
        const { mimic } = await render({ selectable: new Set(['a']), selected: 'elsewhere' });

        expect(await mimic.isDimmed()).toBe(false);
    });

    it('keeps the selection of the screen when nothing can be selected here', async () => {
        const { mimic, selected } = await render({ selected: 'a' });

        await mimic.clickBesideNodes();
        await mimic.pressEscape();

        expect(selected()).toBe('a');
    });

    it('refuses a scheme that is not valid and names the problem', async () => {
        const links = [{ id: 'ab', from: { node: 'a', port: 'top' }, to: { node: 'c' } }];

        await expect(render({ scheme: { ...SCHEME, links } })).rejects.toThrow('node "c"');
    });
});
