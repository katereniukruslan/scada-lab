import type { LiveFeed, ParseResult } from '../../../core/channels';
import type { TagChanges } from '../model/tag';

export type TelemetryStream = LiveFeed<ParseResult<TagChanges>>;
