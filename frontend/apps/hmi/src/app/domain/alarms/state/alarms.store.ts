import { computed, ErrorHandler, inject } from '@angular/core';

import { catchError, defer, EMPTY, mergeMap, pipe, switchMap, tap, timeout } from 'rxjs';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod, type RxMethod } from '@ngrx/signals/rxjs-interop';

import { CHANNEL_CONFIG, injectRetrySchedule, overLink, type ParseResult } from '../../../core/channels';
import { CONTRACT_MISMATCH, describeDataError, isRetryable } from '../../../core/errors';
import { afterFailure, LOADING, mapLoadable, outdated, result, type Loadable } from '../../../core/loadable';
import { ALARMS_STREAM } from '../api/alarms-stream';
import { AlarmsApi } from '../api/alarms.api';
import { countByPriority, inOrderOfImportance, needsAcknowledgement, type Alarm, type AlarmList } from '../model/alarm';
import { describeAcknowledgeError } from './describe-alarm-error';

interface AlarmsState {
    /** What the server said; whether the link still holds is not in it. */
    readonly _data: Loadable<AlarmList>;
    /** Occurrences whose acknowledgement is on its way: from the click until the list shows it, or the refusal. */
    readonly _sent: readonly string[];
    readonly acknowledgeError: string | null;
}

function occurrence({ id, number }: Alarm): string {
    return `${id}#${String(number)}`;
}

/**
 * The alarms as they are now, for the header and the screen. The hub sends the whole list with every change (ADR-0043),
 * so there are no deltas and no gaps: the newer list wins.
 */
export const AlarmsStore = signalStore(
    { providedIn: 'root' },
    withState<AlarmsState>({ _data: LOADING, _sent: [], acknowledgeError: null }),
    withProps(() => ({
        _stream: inject(ALARMS_STREAM),
        _api: inject(AlarmsApi),
        _config: inject(CHANNEL_CONFIG),
        _errors: inject(ErrorHandler),
    })),
    withComputed(({ _data, _stream }) => {
        /** From the most important one. */
        const alarms = computed(() =>
            mapLoadable(overLink(_data(), _stream.liveness()), (list) => inOrderOfImportance(list.alarms)),
        );

        return { alarms, counts: computed(() => mapLoadable(alarms(), countByPriority)) };
    }),
    withMethods((store) => {
        const retries = injectRetrySchedule()(() => {
            // Without a link the next connection asks anyway.
            if (store._stream.liveness() === 'live') load();
        });

        function receive(list: AlarmList): void {
            retries.recovered();
            const last = store._data();
            // Only two lists of one connection compare: a restarted server counts from the beginning.
            const isOld = last.state === 'result' && list.sequence <= last.value.sequence;
            const known = isOld ? last.value : list;
            const waiting = new Set(known.alarms.filter(needsAcknowledgement).map(occurrence));

            patchState(store, {
                _data: result(known),
                _sent: store._sent().filter((sent) => waiting.has(sent)),
            });
        }

        function fail(error: string): void {
            patchState(store, { _data: afterFailure(store._data(), error) });
        }

        const load: RxMethod<void> = rxMethod(
            pipe(
                switchMap(() =>
                    defer(() => store._api.getList()).pipe(
                        timeout(store._config.requestTimeoutMs),
                        catchError((error: unknown) => {
                            fail(describeDataError(error, 'alarms'));
                            if (isRetryable(error)) retries.failed();

                            return EMPTY;
                        }),
                        tap(receive),
                    ),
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
                    patchState(store, { _data: outdated(store._data()), _sent: [] });
                    retries.recovered();
                    load();
                }),
            ),
            /** A message that fails the contract is never silent, and the next good one makes up for it: it is whole. */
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
