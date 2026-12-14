import type { EnvironmentProviders } from '@angular/core';
import { provideUiKit } from '@scadalab/ui-kit';

/**
 * Everything the ui/ components need at application level. The app root calls this, never the kit itself:
 * only ui/ and layout/ know which kit is behind them (ADR-0022).
 */
export function provideUi(): EnvironmentProviders {
  return provideUiKit();
}
