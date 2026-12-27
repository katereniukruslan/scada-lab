import { TestBed } from '@angular/core/testing';

import { provideDisplay, type DisplayOptions } from './app.display';
import { TIME_DISPLAY } from './ui';

function noonHere(time: DisplayOptions['time']): string {
    TestBed.configureTestingModule({
        providers: [
            provideDisplay({
                density: 'compact',
                font: 'plex',
                theme: { initial: 'light', userCanSwitch: true },
                time,
            }),
        ],
    });

    return TestBed.inject(TIME_DISPLAY).format(new Date(2026, 11, 27, 12), 'short');
}

describe('provideDisplay', () => {
    it('shows the time of the workstation', () => {
        expect(noonHere('local')).toBe('12:00');
    });

    it('shows UTC when asked', () => {
        expect(noonHere('utc')).toBe(new Date(2026, 11, 27, 12).toISOString().slice(11, 16));
    });
});
