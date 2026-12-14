import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  it('shows the product name in the header of the shell', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    // nativeElement is typed `any`: narrow it with a check, never with `as`.
    const element: unknown = fixture.nativeElement;
    if (!(element instanceof HTMLElement)) {
      throw new Error('The root component did not render an element.');
    }
    // The iX header is a web component; Angular sets its `name` as a property (ADR-0022).
    expect(element.querySelector('ix-application-header')?.name).toBe('ScadaLab HMI');
  });
});
