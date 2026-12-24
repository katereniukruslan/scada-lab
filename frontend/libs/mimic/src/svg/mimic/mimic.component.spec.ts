import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { Scheme, SchemeCell, SchemeNode } from '../../scheme/scheme';
import type { LinkStatus, MimicStatuses, NodeStatus } from '../mimic-status';
import type { MimicSymbols } from '../mimic-symbol';
import { Mimic } from './mimic.component';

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

async function render(statuses: MimicStatuses, scheme = SCHEME) {
    const fixture = TestBed.createComponent(Mimic);
    fixture.componentRef.setInput('scheme', scheme);
    fixture.componentRef.setInput('symbols', SYMBOLS);
    fixture.componentRef.setInput('label', 'Test diagram');
    fixture.componentRef.setInput('statuses', statuses);
    await fixture.whenStable();
    const element: unknown = fixture.nativeElement;

    if (!(element instanceof HTMLElement)) throw new Error('Mimic did not render an element.');

    return { fixture, element, find: (selector: string) => element.querySelector(selector) };
}

describe('Mimic', () => {
    it('draws every symbol as SVG at its place: an HTML element inside an SVG would be invisible', async () => {
        const { find } = await render({ nodes: new Map([['a', node('A, 5 kW', '5 kW')]]) });
        const symbol = find('[data-node="a"] hmi-test-box');

        expect(symbol?.namespaceURI).toBe('http://www.w3.org/2000/svg');
        expect(symbol?.querySelector('text')).toBeInstanceOf(SVGElement);
        expect(symbol?.textContent).toBe('a: 5 kW');
        expect(find('[data-node="a"]')?.getAttribute('transform')).toBe('translate(50 50)');
        expect(find('[data-node="a"]')?.getAttribute('aria-label')).toBe('A, 5 kW');
    });

    it('says "unknown" for a node nobody gave a status', async () => {
        const { find } = await render({ nodes: new Map() });

        expect(find('[data-node="b"]')?.getAttribute('aria-label')).toBe('b, state unknown');
    });

    it('joins the ports by a plain line when the link has no status', async () => {
        const { find } = await render({ nodes: new Map() });

        expect(find('polyline')?.getAttribute('points')).toBe('60,50 240,50');
        expect(find('[data-link="ab"]')?.hasAttribute('data-reached')).toBe(false);
    });

    it('marks a link that lets nothing through apart from one nobody knows about', async () => {
        const { fixture, find } = await render({
            nodes: new Map(),
            links: link({ passes: 'no', condition: 'critical' }),
        });

        expect(find('.cross')?.parentElement?.getAttribute('transform')).toBe('translate(150 50)');
        expect(find('.question')).toBeNull();

        fixture.componentRef.setInput('statuses', {
            nodes: new Map(),
            links: link({ passes: 'unknown', reached: 'unknown' }),
        });
        await fixture.whenStable();

        expect(find('.cross')).toBeNull();
        expect(find('.question')).not.toBeNull();
        expect(find('[data-link="ab"]')?.getAttribute('data-reached')).toBe('unknown');
    });

    it('draws a link closed on purpose with a bar and its word, not as broken', async () => {
        const { find } = await render({ nodes: new Map(), links: link({ passes: 'no', caption: 'standby' }) });

        expect(find('.bar')).not.toBeNull();
        expect(find('.cross')).toBeNull();
        expect(find('[data-link="ab"]')?.textContent).toContain('standby');
    });

    it('keeps the element of a symbol when only its status changes', async () => {
        const { fixture, find } = await render({ nodes: new Map([['a', node('A', '5 kW')]]) });
        const before = find('[data-node="a"] hmi-test-box');
        fixture.componentRef.setInput('statuses', { nodes: new Map([['a', node('A', '6 kW')]]) });
        await fixture.whenStable();

        expect(find('[data-node="a"] hmi-test-box')).toBe(before);
        expect(before?.textContent).toBe('a: 6 kW');
    });

    it('selects nothing unless the screen allows it', async () => {
        const { find } = await render({ nodes: new Map() });

        expect(find('[data-node="a"]')?.getAttribute('role')).toBe('img');
        expect(find('[data-node][tabindex]')).toBeNull();
    });

    it('selects by click, and takes it back by a second one', async () => {
        const { fixture, find } = await render({ nodes: new Map() });
        fixture.componentRef.setInput('selectable', new Set(['a']));
        await fixture.whenStable();
        const frame = find('[data-node="a"] .frame');

        // Centred on the node, whatever the symbol draws.
        expect(['x', 'y', 'width', 'height'].map((name) => frame?.getAttribute(name))).toEqual([
            '-22',
            '-12',
            '44',
            '24',
        ]);

        const click = () => find('[data-node="a"] .frame')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

        click();
        await fixture.whenStable();

        expect(fixture.componentInstance.selected()).toBe('a');
        expect(find('[data-node="a"]')?.getAttribute('aria-pressed')).toBe('true');

        click();

        expect(fixture.componentInstance.selected()).toBeNull();
    });

    it('steps back while a node is selected; a click beside the nodes takes the selection back', async () => {
        const { fixture, find } = await render({ nodes: new Map() });
        fixture.componentRef.setInput('selectable', new Set(['a']));
        fixture.componentRef.setInput('selected', 'a');
        await fixture.whenStable();
        expect(find('.canvas')?.classList.contains('dimmed')).toBe(true);

        find('svg')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBeNull();
        expect(find('.canvas')?.classList.contains('dimmed')).toBe(false);
    });

    it('is one Tab stop: arrows move the focus, Enter selects, Escape clears', async () => {
        const { fixture, element, find } = await render({ nodes: new Map() });
        fixture.componentRef.setInput('selectable', new Set(['a', 'b']));
        await fixture.whenStable();
        document.body.append(element);
        const press = async (id: string, key: string) => {
            const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
            find(`[data-node="${id}"]`)?.dispatchEvent(event);
            await fixture.whenStable();

            return event.defaultPrevented;
        };

        expect(find('[data-node="a"]')?.getAttribute('tabindex')).toBe('0');
        expect(find('[data-node="b"]')?.getAttribute('tabindex')).toBe('-1');

        expect(await press('a', 'ArrowRight')).toBe(true);
        expect(document.activeElement).toBe(find('[data-node="b"]'));
        expect(find('[data-node="b"]')?.getAttribute('tabindex')).toBe('0');
        expect(fixture.componentInstance.selected()).toBeNull();

        await press('b', 'Enter');

        expect(fixture.componentInstance.selected()).toBe('b');

        await press('b', 'Escape');

        expect(fixture.componentInstance.selected()).toBeNull();
        expect(await press('b', 'Tab')).toBe(false);
    });

    it('refuses a scheme that is not valid and names the problem', async () => {
        const links = [{ id: 'ab', from: { node: 'a', port: 'top' }, to: { node: 'c' } }];

        await expect(render({ nodes: new Map() }, { ...SCHEME, links })).rejects.toThrow('node "c"');
    });
});
