import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Shell } from './layout';

@Component({
  selector: 'hmi-root',
  imports: [Shell],
  template: '<hmi-shell />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
