import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { LoadingBar } from './layout/loading-bar';

@Component({
    selector: 'hmi-root',
    imports: [LoadingBar, RouterOutlet],
    template: '<hmi-loading-bar /><router-outlet />',
    styleUrl: './app.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
