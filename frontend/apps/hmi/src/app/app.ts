import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Shell } from './layout';

@Component({
  selector: 'hmi-root',
  imports: [Shell],
  template: '<hmi-shell />',
  // A custom element is inline by default; the line box under ix-application makes the page taller than the window.
  styles: ':host { display: block; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
