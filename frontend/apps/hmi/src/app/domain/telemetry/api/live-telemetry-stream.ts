import { computed, inject, signal } from '@angular/core';

import { catchError, EMPTY, merge, Subject, switchMap, tap } from 'rxjs';

import { ChannelRegistry, type ParseResult } from '../../../core/channels';
import type { TagChanges } from '../model/tag';
import { parseTagsChanged } from './tag.schema';
import type { TelemetryStream } from './telemetry-stream';

const CHANNEL_PATH = '/hubs/telemetry';
const TAGS_CHANGED = 'TagsChanged';
const ALL_TAGS = 'all';

export function liveTelemetryStream(): TelemetryStream {
    const channel = inject(ChannelRegistry).open(CHANNEL_PATH);
    const feed = channel.feed(TAGS_CHANGED, parseTagsChanged);
    const refused = new Subject<ParseResult<TagChanges>>();
    const subscribed = signal(false);

    return {
        state: computed(() => (feed.state() === 'connected' && !subscribed() ? 'connecting' : feed.state())),
        connected: feed.connected.pipe(
            tap(() => {
                subscribed.set(false);
            }),
            switchMap(() =>
                channel.invoke('Subscribe', ALL_TAGS).pipe(
                    tap(() => {
                        subscribed.set(true);
                    }),
                    catchError((error: unknown) => {
                        // A connection lost meanwhile is not a refusal: `state` tells it, the next connection subscribes again.
                        if (channel.state() === 'connected') {
                            refused.next({ ok: false, error: `Subscribe ${ALL_TAGS}: ${String(error)}` });
                        }

                        return EMPTY;
                    }),
                ),
            ),
        ),
        messages: merge(feed.messages, refused),
    };
}
