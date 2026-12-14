import { DOCUMENT } from '@angular/common';
import {
  type EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  provideEnvironmentInitializer,
} from '@angular/core';
import { addIcons } from '@siemens/ix-icons';
import { iconAnalysis, iconTable } from '@siemens/ix-icons/icons';

/**
 * Sets up the kit once for the application (ADR-0022):
 * - the theme: light `community`, as the attributes on <html> that the iX theme CSS selects on. `ix-application`
 *   applies its `theme` and `colorSchema` inputs only when they change, not at first render (iX 6.1.0, @Watch), so
 *   the shell cannot set them;
 * - the icons the screens use, so no SVG assets are copied.
 * The iX components register their own custom elements; iX needs no other provider.
 */
export function provideUiKit(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideEnvironmentInitializer(() => {
      const root = inject(DOCUMENT).documentElement;
      root.dataset['ixTheme'] = 'community';
      root.dataset['ixColorSchema'] = 'light';
      addIcons({ iconAnalysis, iconTable });
    }),
  ]);
}
