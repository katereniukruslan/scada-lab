import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/**
 * The application shell, visible on every screen (ADR-0014: layout).
 * Skeleton: the header holds the product name; navigation and the connection indicator come later.
 */
@Component({
  selector: 'hmi-shell',
  imports: [RouterOutlet],
  templateUrl: './shell.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {}
