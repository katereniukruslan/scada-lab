import { computed, inject } from '@angular/core';

import { filter, firstValueFrom, pipe, switchMap, tap, timeout, type Observable } from 'rxjs';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod, type RxMethod } from '@ngrx/signals/rxjs-interop';

import { CHANNEL_CONFIG, ConnectionStore, injectRetrySchedule, type ChannelState } from '../../../core/channels';
import { afterFailure, LOADING, result, type Loadable } from '../../../core/loadable';
import { AccessApi } from '../api/access.api';
import type { Credentials, Permission, Session } from '../model/session';
import { describeSessionError } from './describe-session-error';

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
        _connection: inject(ConnectionStore),
        _config: inject(CHANNEL_CONFIG),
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
                            () => true, // no hub on the login page: nothing else would ask again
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
        ): Promise<boolean> {
            patchState(store, { isChanging: true, changeError: null });

            try {
                const answer = await firstValueFrom(request.pipe(timeout(store._config.requestTimeoutMs)));
                patchState(store, { session: result(sessionOf(answer)) });
                load(); // Drops an answer still on its way from before the change.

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
            logIn: (credentials: Credentials): Promise<boolean> =>
                change(store._api.logIn(credentials), (session) => session),
            logOut: (): Promise<boolean> => change(store._api.logOut(), () => null),
            may(permission: Permission): boolean {
                const data = store.session();

                switch (data.state) {
                    case 'loading':
                    case 'error':
                        return false;
                    case 'result':
                    case 'stale':
                        return data.value?.permissions.includes(permission) ?? false;
                }
            },
            forgetError(): void {
                patchState(store, { changeError: null });
            },
            _reloadOnConnection: rxMethod<ChannelState | null>(
                pipe(
                    filter((state) => state === 'connected' || state === 'disconnected'),
                    tap(() => {
                        retries.recovered();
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
            store._reloadOnConnection(store._connection.state);
        },
    }),
);

export type SessionStore = InstanceType<typeof SessionStore>;
