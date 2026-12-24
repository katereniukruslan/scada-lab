import { inject } from '@angular/core';

import { catchError, EMPTY, merge, Subject, switchMap } from 'rxjs';

import { ChannelRegistry } from '../../../core/channels';
import type { TagChanges } from '../model/tag';
import { parseTagsChanged, type ParseResult } from './tag.schema';
import type { TelemetryStream } from './telemetry-stream';

const CHANNEL_PATH = '/hubs/telemetry';
const TAGS_CHANGED = 'TagsChanged';
const ALL_TAGS = 'all';

/** `connected` waits for the subscription: a snapshot asked for earlier could miss changes (ADR-0038). */
export function liveTelemetryStream(): TelemetryStream {
    const channel = inject(ChannelRegistry).open(CHANNEL_PATH);
    const feed = channel.feed(TAGS_CHANGED, parseTagsChanged);
    const refused = new Subject<ParseResult<TagChanges>>();

    return {
        liveness: feed.liveness,
        connected: feed.connected.pipe(
            switchMap(() =>
                channel.invoke('Subscribe', ALL_TAGS).pipe(
                    // TODO: a link lost during Subscribe also ends here and is shown as data the page does not understand.
                    // Only an error answered by the hub is a refusal; leave a closed connection to `liveness`.
                    catchError((error: unknown) => {
                        refused.next({ ok: false, error: `Subscribe ${ALL_TAGS}: ${String(error)}` });

                        return EMPTY;
                    }),
                ),
            ),
        ),
        messages: merge(feed.messages, refused),
    };
}
