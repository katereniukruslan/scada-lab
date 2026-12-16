import type { LiveFeed } from '../../../core/channels';
import type { TagDelta } from '../model/tag';
import type { ParseResult } from './tag.schema';

export type TelemetryStream = LiveFeed<ParseResult<TagDelta>>;
