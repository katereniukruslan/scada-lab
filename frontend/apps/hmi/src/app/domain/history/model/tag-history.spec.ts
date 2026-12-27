import { endAtLastCollected, type TagHistory } from './tag-history';

const at = (second: number): Date => new Date(Date.UTC(2026, 11, 26, 10, 0, second));

function collectedUntil(second: number): TagHistory {
    return { from: at(0), to: at(59), spans: [{ from: at(0), to: at(second), min: 1, max: 1, quality: 'Good' }] };
}

describe('endAtLastCollected', () => {
    it('leaves out the last seconds the collector has not written yet', () => {
        expect(endAtLastCollected(collectedUntil(57)).to).toEqual(at(57));
    });

    it('keeps a real gap at the end', () => {
        expect(endAtLastCollected(collectedUntil(40)).to).toEqual(at(59));
    });

    it('keeps the range when nothing was collected', () => {
        const nothing = { from: at(0), to: at(59), spans: [] };

        expect(endAtLastCollected(nothing)).toEqual(nothing);
    });
});
