import { computed, inject } from '@angular/core';

import { filter, firstValueFrom, interval, merge, pipe, Subject, switchMap, tap, timeout, type Observable } from 'rxjs';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod, type RxMethod } from '@ngrx/signals/rxjs-interop';

import { PageActivity } from '../../../core/browser';
import { Loadable } from '../../../core/loadable';
import { busyKeys, UNAUTHORIZED_REQUESTS } from '../../../core/requests';
import { injectRetrySchedule, RETRY_CONFIG } from '../../../core/retry';
import { AccessApi } from '../api/access.api';
import { describeSessionError } from '../api/describe-session-error';
import type { Credentials, Session } from '../model/session';
import { SESSION_BROADCAST, type SessionMessage } from './session-broadcast';

const ASK_AGAIN_MS = 30_000;

interface SessionState {
    readonly session: Loadable<Session | null>;
    readonly changeError: string | null;
}

export const SessionStore = signalStore(
    { providedIn: 'root' },
    withState<SessionState>({ session: Loadable.loading, changeError: null }),
    withProps(() => ({
        _api: inject(AccessApi),
        _page: inject(PageActivity),
        _config: inject(RETRY_CONFIG),
        _broadcast: inject(SESSION_BROADCAST),
        _unauthorizedRequests: inject(UNAUTHORIZED_REQUESTS),
        _loggedInHere: new Subject<void>(),
        _busy: busyKeys<SessionMessage>(),
    })),
    withProps(({ _loggedInHere, _broadcast, _busy }) => ({
        isChanging: _busy.any,
        loggedIn: merge(_loggedInHere, _broadcast.received('login')),
    })),
    withMethods((store) => {
        const retries = injectRetrySchedule()(() => {
            load();
        });

        const load: RxMethod<void> = rxMethod(
            pipe(
                switchMap(() =>
                    retries
                        .request(
                            () => store._api.getSession(),
                            (error) => {
                                patchState(store, {
                                    session: Loadable.afterFailure(store.session(), describeSessionError(error)),
                                });
                            },
                            () => true,
                        )
                        .pipe(
                            tap((session) => {
                                retries.recovered();
                                patchState(store, { session: Loadable.result(session) });
                            }),
                        ),
                ),
            ),
        );

        async function change<TAnswer>(
            request: Observable<TAnswer>,
            sessionOf: (answer: TAnswer) => Session | null,
            message: SessionMessage,
        ): Promise<boolean> {
            patchState(store, { changeError: null });

            try {
                await firstValueFrom(
                    request.pipe(
                        timeout(store._config.requestTimeoutMs),
                        tap((answer) => {
                            patchState(store, { session: Loadable.result(sessionOf(answer)) });
                            load(); // Drops an answer still on its way from before the change.
                            store._broadcast.send(message);
                        }),
                        store._busy.track(message),
                    ),
                );

                return true;
            } catch (error: unknown) {
                patchState(store, { changeError: describeSessionError(error) });

                return false;
            }
        }

        return {
            _load: load,
            async logIn(credentials: Credentials): Promise<boolean> {
                const isDone = await change(store._api.logIn(credentials), (session) => session, 'login');

                if (isDone) store._loggedInHere.next();

                return isDone;
            },
            logOut: (): Promise<boolean> => change(store._api.logOut(), () => null, 'logout'),
            forgetError(): void {
                patchState(store, { changeError: null });
            },
            _askAgain: rxMethod<unknown>(
                pipe(
                    filter(() => !store.isChanging()), // a login ends the old session before the browser has the new one
                    tap(() => {
                        load();
                    }),
                ),
            ),
        };
    }),
    withComputed((store) => ({
        isSettled: computed(() => store.session().state !== 'loading'),
    })),
    withHooks({
        onInit(store) {
            store._load();
            store._askAgain(
                merge(
                    interval(ASK_AGAIN_MS).pipe(filter(() => !store._page.isHidden())),
                    store._page.wakeUps,
                    store._unauthorizedRequests,
                    store._broadcast.received('login'),
                    store._broadcast.received('logout'),
                ),
            );
        },
    }),
);

export type SessionStore = InstanceType<typeof SessionStore>;
