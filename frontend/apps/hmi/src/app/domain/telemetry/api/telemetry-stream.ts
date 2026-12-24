import type { LiveFeed } from '../../../core/channels';
import type { TagChanges } from '../model/tag';
import type { ParseResult } from './tag.schema';

export type TelemetryStream = LiveFeed<ParseResult<TagChanges>>;
