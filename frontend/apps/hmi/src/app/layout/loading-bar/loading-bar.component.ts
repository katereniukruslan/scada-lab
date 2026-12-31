import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';

import { LoadingBlocks } from '../../core/loadable';

@Component({
    selector: 'hmi-loading-bar',
    template: '<div></div>',
    styleUrl: './loading-bar.style.css',
    host: { 'aria-hidden': 'true', '[class.active]': 'isActive()' },
})
export class LoadingBar {
    private readonly navigation = inject(Router).currentNavigation;
    private readonly loadingBlocks = inject(LoadingBlocks);

    protected readonly isActive = computed(() => this.navigation() !== null || this.loadingBlocks.any());
}
