import { computed, inject } from '@angular/core';

import { filter, firstValueFrom, interval, merge, pipe, Subject, switchMap, tap, timeout, type Observable } from 'rxjs';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod, type RxMethod } from '@ngrx/signals/rxjs-interop';

import { PageActivity } from '../../../core/browser';
import { CHANNEL_CONFIG, injectRetrySchedule } from '../../../core/channels';
import { afterFailure, lastKnownOr, LOADING, result, type Loadable } from '../../../core/loadable';
import { AccessApi } from '../api/access.api';
import { SESSION_BROADCAST, type SessionMessage } from '../api/session-broadcast';
import { UNAUTHORIZED_REQUESTS } from '../api/unauthorized';
import type { Credentials, Permission, Session } from '../model/session';
import { describeSessionError } from './describe-session-error';

/** The server does not say when a session ends or a user is disabled. */
const ASK_AGAIN_MS = 30_000;

interface SessionState {
    readonly session: Loadable<Session | null>;
    readonly isChanging: boolean;
    readonly changeError: string | null;
}

export const SessionStore = signalStore(
    { providedIn: 'root' },
    withState<SessionState>({ session: LOADING, isChanging: false, changeError: null }),
    withProps(() => ({
        _api: inject(AccessApi),
        _unauthorizedRequests: inject(UNAUTHORIZED_REQUESTS),
        _page: inject(PageActivity),
        _broadcast: inject(SESSION_BROADCAST),
        _config: inject(CHANNEL_CONFIG),
        _loggedInHere: new Subject<void>(),
    })),
    withProps(({ _loggedInHere, _broadcast }) => ({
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
                                    session: afterFailure(store.session(), describeSessionError(error)),
                                });
                            },
                            () => true, // it is asked every 30 s anyway
                        )
                        .pipe(
                            tap((session) => {
                                retries.recovered();
                                patchState(store, { session: result(session) });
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
            patchState(store, { isChanging: true, changeError: null });

            try {
                const answer = await firstValueFrom(request.pipe(timeout(store._config.requestTimeoutMs)));
                patchState(store, { session: result(sessionOf(answer)) });
                load(); // Drops an answer still on its way from before the change.
                store._broadcast.send(message);

                return true;
            } catch (error: unknown) {
                patchState(store, { changeError: describeSessionError(error) });

                return false;
            } finally {
                patchState(store, { isChanging: false });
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
            may: (permission: Permission): boolean =>
                lastKnownOr(store.session(), null)?.permissions.includes(permission) ?? false,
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
        hasAccess: computed(() => store.may('plant.read')),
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
