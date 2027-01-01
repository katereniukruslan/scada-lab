import { Pipe, type PipeTransform } from '@angular/core';

import { TREND_PARAMS } from '../../../core/navigation';

@Pipe({ name: 'trendParams' })
export class TrendParamsPipe implements PipeTransform {
    public transform(name: string): Record<string, string> {
        return { [TREND_PARAMS.tag]: name };
    }
}
