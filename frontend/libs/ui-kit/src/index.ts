// Public API of ui-kit (ADR-0022): the iX components ui/ and layout/ may use, and the kit's setup.
// A component is added here when it is first needed; the list shows which part of iX the HMI uses.
export {
  IxApplication,
  IxApplicationHeader,
  IxContent,
  IxContentHeader,
  IxMenu,
  IxMenuCategory,
  IxMenuItem,
} from '@siemens/ix-angular/standalone';
export { provideUiKit } from './provide-ui-kit';
