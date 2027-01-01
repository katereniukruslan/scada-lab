import { computed, ErrorHandler, inject } from '@angular/core';

import {
    catchError,
    concatWith,
    defer,
    EMPTY,
    filter,
    finalize,
    mergeMap,
    pipe,
    switchMap,
    takeUntil,
    tap,
    timeout,
    timer,
} from 'rxjs';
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
    acknowledgeableOccurrences,
    countByPriority,
    inOrderOfImportance,
    needsAcknowledgement,
    occurrence,
    type Alarm,
    type AlarmList,
} from '../model/alarm';

interface AcknowledgeFailure {
    readonly id: string;
    readonly text: string;
    readonly uncertainFor: string | null;
}

interface AlarmsState {
    readonly _data: Loadable<AlarmList>;
    readonly _sent: readonly string[];
    readonly _failures: readonly AcknowledgeFailure[];
}

/** An unknown outcome is about one occurrence. A refusal is about the alarm: after a 409 its occurrence is a new one. */
function unresolved(failures: readonly AcknowledgeFailure[], alarms: readonly Alarm[]): readonly AcknowledgeFailure[] {
    const waiting = alarms.filter(needsAcknowledgement);
    const ids = new Set(waiting.map(({ id }) => id));
    const occurrences = new Set(waiting.map(occurrence));

    return failures.filter(({ id, uncertainFor }) =>
        uncertainFor === null ? ids.has(id) : occurrences.has(uncertainFor),
    );
}

export const AlarmsStore = signalStore(
    withState<AlarmsState>({ _data: Loadable.loading, _sent: [], _failures: [] }),
    withProps(() => ({
        _stream: inject(ALARMS_STREAM),
        _api: inject(AlarmsApi),
        _config: inject(RETRY_CONFIG),
        _errors: inject(ErrorHandler),
    })),
    withComputed(({ _data, _stream, _failures }) => {
        const alarms = computed(() =>
            Loadable.map(staleUnlessConnected(_data(), _stream.state()), (list) => inOrderOfImportance(list.alarms)),
        );

        return {
            alarms,
            _acknowledgeable: computed(() => {
                const list = alarms();

                return acknowledgeableOccurrences(Loadable.isCurrent(list) ? list.value : null);
            }),
            acknowledgeError: computed(() => {
                const failures = _failures();

                return failures.length === 0 ? null : failures.map(({ text }) => text).join(' ');
            }),
            counts: computed(() => Loadable.map(alarms(), countByPriority)),
        };
    }),
    withMethods((store) => {
        const retries = injectRetrySchedule()(() => {
            if (store._stream.state() === 'connected') load();
        });

        function receive(list: AlarmList): void {
            retries.recovered();
            const last = store._data();
            // Only two lists of one connection compare: a restarted server counts from the beginning.
            const isOld = Loadable.isCurrent(last) && list.sequence <= last.value.sequence;
            const known = isOld ? last.value : list;
            const waiting = new Set(known.alarms.filter(needsAcknowledgement).map(occurrence));

            patchState(store, {
                _data: Loadable.result(known),
                _failures: unresolved(store._failures(), known.alarms),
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

        function canAcknowledge(alarm: Alarm): boolean {
            return store._acknowledgeable().has(occurrence(alarm));
        }

        function isBeingAcknowledged(alarm: Alarm): boolean {
            return store._sent().includes(occurrence(alarm));
        }

        // A reconnect or a new occurrence can allow another attempt before the earlier HTTP response.
        const latestAttempt = new Map<string, number>();

        function reportFailure(alarm: Alarm, text: string, uncertainFor: string | null): void {
            const key = occurrence(alarm);
            const failures = [...store._failures(), { id: alarm.id, text, uncertainFor }];
            const list = store.alarms();

            patchState(store, {
                _sent: store._sent().filter((sent) => sent !== key),
                // The list can settle it before the answer comes (ADR-0043). An old list settles nothing.
                _failures: Loadable.isCurrent(list) ? unresolved(failures, list.value) : failures,
            });
        }

        // CMD-1, CMD-2: allow one interval for SignalR and one for the recovery read. Never repeat the POST.
        function checkConfirmation(alarm: Alarm, attempt: number) {
            const pending = () => latestAttempt.get(alarm.id) === attempt && isBeingAcknowledged(alarm);
            const wait = store._config.requestTimeoutMs;

            return timer(wait).pipe(
                filter(pending),
                switchMap(() => {
                    if (store._stream.state() === 'connected') load();

                    return timer(wait);
                }),
                filter(pending),
                tap(() => {
                    reportFailure(
                        alarm,
                        `${alarm.subject}: the alarm list has not confirmed acknowledgement.`,
                        occurrence(alarm),
                    );
                }),
            );
        }

        return {
            canAcknowledge,
            isBeingAcknowledged,
            acknowledge: rxMethod<Alarm>(
                pipe(
                    filter((alarm) => canAcknowledge(alarm) && !isBeingAcknowledged(alarm)),
                    mergeMap((alarm, attempt) => {
                        const { id, subject } = alarm;
                        const key = occurrence(alarm);
                        latestAttempt.set(id, attempt);
                        patchState(store, {
                            _sent: [...store._sent(), key],
                            _failures: store._failures().filter((failure) => failure.id !== id),
                        });

                        return defer(() => store._api.acknowledge(alarm)).pipe(
                            timeout(store._config.requestTimeoutMs),
                            concatWith(checkConfirmation(alarm, attempt)),
                            catchError((error: unknown) => {
                                if (latestAttempt.get(id) !== attempt) return EMPTY;
                                const failure = describeAcknowledgeError(error, subject);

                                const uncertainFor = failure.kind === 'unknown' ? key : null;
                                reportFailure(alarm, failure.text, uncertainFor);

                                return EMPTY;
                            }),
                            finalize(() => {
                                if (latestAttempt.get(id) === attempt) latestAttempt.delete(id);
                            }),
                        );
                    }),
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
                    // LIVE-1: the hub only sends changes. This may be the last push for hours.
                    retries.scheduleIfIdle();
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
