import { TestBed } from '@angular/core/testing';

import { NOW, workstationTimeFormat } from '../../../core/time';
import { TIME_FORMAT } from '../../../ui';
import { Clock } from './clock.component';

describe('Clock', () => {
    it('shows the local time of this workstation, the zone is in the title', async () => {
        TestBed.configureTestingModule({
            providers: [
                { provide: TIME_FORMAT, useValue: workstationTimeFormat },
                { provide: NOW, useValue: () => new Date(2026, 11, 24, 19, 36, 1) },
            ],
        });
        const fixture = TestBed.createComponent(Clock);
        await fixture.whenStable();
        const element: unknown = fixture.nativeElement;

        if (!(element instanceof HTMLElement)) throw new Error('Clock did not render an element.');

        expect(element.textContent.trim()).toBe('19:36:01');
        expect(element.querySelector('time')?.title).toMatch(/^24 December 2026, GMT/);
    });
});
