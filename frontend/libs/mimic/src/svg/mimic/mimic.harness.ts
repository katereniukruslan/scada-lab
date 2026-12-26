import { ComponentHarness, HarnessPredicate, TestKey, type ModifierKeys } from '@angular/cdk/testing';

/** What the middle of a link shows about letting power through. */
export type LinkMark = 'open' | 'broken' | 'unknown';

/** The diagram as a person uses it. Only the harnesses know its elements and classes. */
export class MimicHarness extends ComponentHarness {
    public static readonly hostSelector = 'hmi-mimic';

    private readonly canvas = this.locatorFor('.canvas');
    private readonly drawing = this.locatorFor('svg');

    public async getNode(id: string): Promise<MimicNodeHarness> {
        return this.locatorFor(MimicNodeHarness.with(id))();
    }

    public async getLink(id: string): Promise<MimicLinkHarness> {
        return this.locatorFor(MimicLinkHarness.with(id))();
    }

    public async clickBesideNodes(): Promise<void> {
        await (await this.drawing()).click();
    }

    public async pressEscape(): Promise<void> {
        await (await this.drawing()).sendKeys(TestKey.ESCAPE);
    }

    /** Whether the diagram steps back behind the selected node. */
    public async isDimmed(): Promise<boolean> {
        return (await this.canvas()).hasClass('dimmed');
    }

    /** Whether Tab stops at the diagram itself and not at one of its nodes. */
    public async isTabStop(): Promise<boolean> {
        return (await (await this.canvas()).getAttribute('tabindex')) === '0';
    }
}

export class MimicNodeHarness extends ComponentHarness {
    public static readonly hostSelector = '[data-node]';

    public static with(id: string): HarnessPredicate<MimicNodeHarness> {
        return new HarnessPredicate(MimicNodeHarness, { selector: `[data-node="${id}"]` });
    }

    public async getLabel(): Promise<string | null> {
        return (await this.host()).getAttribute('aria-label');
    }

    public async getText(): Promise<string> {
        return (await this.host()).text();
    }

    public async getPlace(): Promise<string | null> {
        return (await this.host()).getAttribute('transform');
    }

    public async getFrame(): Promise<readonly (string | null)[]> {
        const frame = await this.locatorFor('.frame')();

        return Promise.all(['x', 'y', 'width', 'height'].map((name) => frame.getAttribute(name)));
    }

    public async isSelectable(): Promise<boolean> {
        return (await (await this.host()).getAttribute('role')) === 'button';
    }

    public async isSelected(): Promise<boolean> {
        return (await (await this.host()).getAttribute('aria-pressed')) === 'true';
    }

    public async isTabStop(): Promise<boolean> {
        return (await (await this.host()).getAttribute('tabindex')) === '0';
    }

    public async isFocused(): Promise<boolean> {
        return (await this.host()).isFocused();
    }

    public async click(): Promise<void> {
        await (await this.host()).click();
    }

    public async press(key: TestKey | string, modifiers: ModifierKeys = {}): Promise<void> {
        await (await this.host()).sendKeys(modifiers, key);
    }
}

export class MimicLinkHarness extends ComponentHarness {
    public static readonly hostSelector = '[data-link]';

    private readonly line = this.locatorFor('polyline');

    public static with(id: string): HarnessPredicate<MimicLinkHarness> {
        return new HarnessPredicate(MimicLinkHarness, { selector: `[data-link="${id}"]` });
    }

    public async getPoints(): Promise<string | null> {
        return (await this.line()).getAttribute('points');
    }

    public async getText(): Promise<string> {
        return (await this.host()).text();
    }

    /** Whether the power reaches this link; `null` when nobody gave it a status. */
    public async getReached(): Promise<string | null> {
        return (await this.host()).getAttribute('data-reached');
    }

    /** `null` when it lets power through. */
    public async getMark(): Promise<LinkMark | null> {
        if ((await this.locatorForOptional('.bar')()) !== null) return 'open';
        if ((await this.locatorForOptional('.cross')()) !== null) return 'broken';

        return (await this.locatorForOptional('.question')()) === null ? null : 'unknown';
    }

    public async getMarkPlace(): Promise<string | null> {
        return (await this.locatorFor('g')()).getAttribute('transform');
    }
}
