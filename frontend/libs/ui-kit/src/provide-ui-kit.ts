import { DOCUMENT } from '@angular/common';
import {
  type EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  provideEnvironmentInitializer,
} from '@angular/core';
import { addIcons } from '@siemens/ix-icons';
import { HMI_ICONS } from './icons';

export function provideUiKit(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideEnvironmentInitializer(() => {
      const root = inject(DOCUMENT).documentElement;
      root.dataset['ixTheme'] = 'community';
      root.dataset['ixColorSchema'] = 'light';
      addIcons(HMI_ICONS);
    }),
  ]);
}
