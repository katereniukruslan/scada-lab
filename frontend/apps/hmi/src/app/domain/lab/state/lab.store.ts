import { inject } from '@angular/core';

import {
    catchError,
    concat,
    defer,
    EMPTY,
    filter,
    interval,
    map,
    merge,
    mergeMap,
    of,
    pipe,
    startWith,
    Subject,
    switchMap,
    take,
    tap,
    timeout,
    type Observable,
} from 'rxjs';
import { patchState, signalStore, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';

import { PageActivity } from '../../../core/browser';
import { Loadable } from '../../../core/loadable';
import { busyKeys } from '../../../core/requests';
import { RETRY_CONFIG } from '../../../core/retry';
import { labCommandIssue, type LabCommandIssue } from '../api/lab-command-issue';
import { LabApi, type LabTurbine } from '../api/lab.api';

const POLL_MS = 10_000;
const NO_ANSWER = 'The Lab service does not answer. Start it: dotnet run --project lab/ScadaLab.Lab';

interface LabState {
    readonly turbines: Loadable<readonly LabTurbine[]>;
    readonly commandIssues: readonly LabCommandIssue[];
}

interface Command {
    readonly id: string;
    readonly run: () => Observable<unknown>;
}

export const LabStore = signalStore(
    withState<LabState>({ turbines: Loadable.loading, commandIssues: [] }),
    withProps(() => ({
        _api: inject(LabApi),
        _page: inject(PageActivity),
        _refresh: new Subject<void>(),
        _refreshed: new Subject<void>(),
        _config: inject(RETRY_CONFIG),
        _busy: busyKeys(),
    })),
    withMethods((store) => {
        let reading = false;
        const askAgain = defer(() => {
            store._refresh.next();

            return EMPTY;
        });
        const freshList = merge(store._refreshed, askAgain).pipe(take(1));

        // CMD-3: Lab reachability is independent of SCADA telemetry and simulated disconnection.
        function canControl(id: string): boolean {
            const list = store.turbines();

            return (
                Loadable.isCurrent(list) &&
                list.value.some((turbine) => turbine.id === id && turbine.state === 'reachable')
            );
        }

        const execute = rxMethod<Command>(
            pipe(
                filter(({ id }) => canControl(id) && !store._busy.has(id)),
                tap(({ id }) => {
                    patchState(store, { commandIssues: store.commandIssues().filter((issue) => issue.id !== id) });
                }),

                mergeMap(({ id, run }) =>
                    concat(
                        run().pipe(
                            timeout(store._config.requestTimeoutMs),
                            catchError((error: unknown) => {
                                // CMD-1: read back state even when the outcome is unknown. Never resend.
                                patchState(store, {
                                    commandIssues: [...store.commandIssues(), labCommandIssue(id, error)],
                                });

                                return EMPTY;
                            }),
                        ),
                        freshList,
                    ).pipe(store._busy.track(id)),
                ),
            ),
        );

        // A command asks for a fresh list at once; switchMap drops an answer that was asked for before it.
        const load = rxMethod<unknown>(
            pipe(
                tap(() => {
                    reading = true;
                }),
                switchMap(() =>
                    store._api.list().pipe(
                        timeout(store._config.requestTimeoutMs),
                        map((turbines) => Loadable.result(turbines)),
                        catchError(() => of(Loadable.afterFailure(store.turbines(), NO_ANSWER))),
                    ),
                ),
                tap((turbines) => {
                    reading = false;
                    patchState(store, { turbines });
                    if (Loadable.isCurrent(turbines)) {
                        // No command can go to a turbine that is gone, so nothing else would clear its issue.
                        const ids = new Set(turbines.value.map(({ id }) => id));
                        patchState(store, { commandIssues: store.commandIssues().filter(({ id }) => ids.has(id)) });
                    }
                    store._refreshed.next();
                }),
            ),
        );

        return {
            canControl,
            isBusy: (id: string): boolean => store._busy.has(id),
            _watch(): void {
                const poll = interval(POLL_MS).pipe(filter(() => !reading && !store._page.isHidden()));
                const wake = store._page.wakeUps.pipe(
                    filter(() => !store._page.isHidden()),
                    // CMD-3: another client may have changed the simulator while this tab was hidden.
                    tap(() => {
                        patchState(store, { turbines: Loadable.toStale(store.turbines()) });
                    }),
                );

                load(merge(store._refresh, wake, poll).pipe(startWith(undefined)));
            },
            refresh(): void {
                store._refresh.next();
            },
            setOffline(id: string, offline: boolean): void {
                execute({ id, run: () => store._api.setOffline(id, offline) });
            },
            setWind(id: string, speedMs: number | null): void {
                execute({ id, run: () => store._api.setWind(id, speedMs) });
            },
            setPower(id: string, percent: number | null): void {
                execute({ id, run: () => store._api.setPower(id, percent) });
            },
        };
    }),
    withHooks({
        onInit(store) {
            store._watch();
        },
    }),
);

export type LabStore = InstanceType<typeof LabStore>;
