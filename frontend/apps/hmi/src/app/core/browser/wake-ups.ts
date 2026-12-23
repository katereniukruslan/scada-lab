import { filter, fromEvent, merge, type Observable } from 'rxjs';

export function wakeUps(document: Document): Observable<unknown> {
    const window = document.defaultView;
    const shown = fromEvent(document, 'visibilitychange').pipe(filter(() => document.visibilityState === 'visible'));

    return window === null ? shown : merge(fromEvent(window, 'online'), shown);
}
