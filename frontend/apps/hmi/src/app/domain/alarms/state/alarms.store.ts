import { computed, ErrorHandler, inject } from '@angular/core';

import { catchError, defer, EMPTY, filter, mergeMap, pipe, switchMap, takeUntil, tap, timeout } from 'rxjs';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod, type RxMethod } from '@ngrx/signals/rxjs-interop';

import { staleUnlessConnected, type ParseResult } from '../../../core/channels';
import { CONTRACT_MISMATCH, describeDataError } from '../../../core/errors';
import { Loadable } from '../../../core/loadable';
import { injectRetrySchedule, RETRY_CONFIG } from '../../../core/retry';
import { ALARMS_STREAM } from '../api/alarms-stream';
import { AlarmsApi } from '../api/alarms.api';
import { describeAcknowledgeError } from '../api/describe-alarm-error';
import {
    countByPriority,
    inOrderOfImportance,
    needsAcknowledgement,
    occurrence,
    type Alarm,
    type AlarmList,
} from '../model/alarm';

interface AlarmsState {
    readonly _data: Loadable<AlarmList>;
    readonly _sent: readonly string[];
    readonly acknowledgeError: string | null;
}

export const AlarmsStore = signalStore(
    withState<AlarmsState>({ _data: Loadable.loading, _sent: [], acknowledgeError: null }),
    withProps(() => ({
        _stream: inject(ALARMS_STREAM),
        _api: inject(AlarmsApi),
        _config: inject(RETRY_CONFIG),
        _errors: inject(ErrorHandler),
    })),
    withComputed(({ _data, _stream }) => {
        const alarms = computed(() =>
            Loadable.map(staleUnlessConnected(_data(), _stream.state()), (list) => inOrderOfImportance(list.alarms)),
        );

        return { alarms, counts: computed(() => Loadable.map(alarms(), countByPriority)) };
    }),
    withMethods((store) => {
        const retries = injectRetrySchedule()(() => {
            if (store._stream.state() === 'connected') load();
        });

        function receive(list: AlarmList): void {
            retries.recovered();
            const last = store._data();
            // Only two lists of one connection compare: a restarted server counts from the beginning.
            const isOld = last.state === 'result' && list.sequence <= last.value.sequence;
            const known = isOld ? last.value : list;
            const waiting = new Set(known.alarms.filter(needsAcknowledgement).map(occurrence));

            patchState(store, {
                _data: Loadable.result(known),
                _sent: store._sent().filter((sent) => waiting.has(sent)),
            });
        }

        function fail(error: string): void {
            patchState(store, { _data: Loadable.afterFailure(store._data(), error) });
        }

        const unreadable = store._stream.messages.pipe(filter((message) => !message.ok));

        const load: RxMethod<void> = rxMethod(
            pipe(
                switchMap(() =>
                    retries
                        .request(
                            () => store._api.getList(),
                            (error) => {
                                fail(describeDataError(error, 'alarms'));
                            },
                        )
                        // An answer on its way may be older than the message nobody could read.
                        .pipe(takeUntil(unreadable), tap(receive)),
                ),
            ),
        );

        return {
            isBeingAcknowledged(alarm: Alarm): boolean {
                return store._sent().includes(occurrence(alarm));
            },
            acknowledge: rxMethod<Alarm>(
                pipe(
                    tap((alarm) => {
                        patchState(store, { _sent: [...store._sent(), occurrence(alarm)], acknowledgeError: null });
                    }),
                    mergeMap((alarm) =>
                        defer(() => store._api.acknowledge(alarm)).pipe(
                            timeout(store._config.requestTimeoutMs),
                            catchError((error: unknown) => {
                                patchState(store, {
                                    _sent: store._sent().filter((sent) => sent !== occurrence(alarm)),
                                    acknowledgeError: describeAcknowledgeError(error, alarm.subject),
                                });

                                return EMPTY;
                            }),
                        ),
                    ),
                ),
            ),
            _connected: rxMethod<unknown>(
                tap(() => {
                    patchState(store, { _data: Loadable.toStale(store._data()), _sent: [] });
                    retries.recovered();
                    load();
                }),
            ),
            _received: rxMethod<ParseResult<AlarmList>>(
                tap((message) => {
                    if (message.ok) {
                        receive(message.value);

                        return;
                    }
                    fail(CONTRACT_MISMATCH);
                    store._errors.handleError(
                        new Error(`A message with alarms does not match the contract: ${message.error}`),
                    );
                }),
            ),
        };
    }),
    withHooks({
        onInit(store) {
            store._connected(store._stream.connected);
            store._received(store._stream.messages);
        },
    }),
);

export type AlarmsStore = InstanceType<typeof AlarmsStore>;
