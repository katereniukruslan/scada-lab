import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';

import { WaitingPlaces } from '../../core/loadable';

@Component({
    selector: 'hmi-loading-bar',
    template: '<div></div>',
    styleUrl: './loading-bar.style.css',
    host: { 'aria-hidden': 'true', '[class.active]': 'isActive()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadingBar {
    private readonly navigation = inject(Router).currentNavigation;
    private readonly waiting = inject(WaitingPlaces);

    protected readonly isActive = computed(() => this.navigation() !== null || this.waiting.any());
}
