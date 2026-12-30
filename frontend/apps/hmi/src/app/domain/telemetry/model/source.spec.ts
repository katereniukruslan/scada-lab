// Table of examples H of ADR-0002 (D9): when a source, not a device, is silent.
import { silentSources } from './source';
import { tagValue, type QualityReason, type TagValue } from './tag';

const AT = new Date('2026-12-30T10:00:00Z');

function tag(name: string, source: string, reason: QualityReason): TagValue {
    return tagValue({
        name,
        value: 1,
        unit: 'kW',
        source,
        quality: reason === 'None' ? 'Good' : 'Bad',
        reason,
        sourceTimestamp: AT,
        receivedTimestamp: AT,
    });
}

describe('silentSources', () => {
    it('H1: every tag of the source lost its link: one source, all its devices', () => {
        expect(
            silentSources([
                tag('WTG02.ActivePower', 'TurbineGateway', 'CommFailure'),
                tag('WTG01.ActivePower', 'TurbineGateway', 'CommFailure'),
                tag('WTG01.WindSpeed', 'TurbineGateway', 'CommFailure'),
            ]),
        ).toEqual([{ source: 'TurbineGateway', devices: ['WTG01', 'WTG02'] }]);
    });

    it.each(['None', 'DeviceUnreachable', 'SourceError', 'ConfigError', 'NoDataYet'] as const)(
        'H2–H4: one tag with reason %s: the source is not known to be silent',
        (reason) => {
            expect(
                silentSources([
                    tag('WTG01.ActivePower', 'TurbineGateway', 'CommFailure'),
                    tag('WTG02.ActivePower', 'TurbineGateway', reason),
                ]),
            ).toEqual([]);
        },
    );

    it('H5: another source that answers does not hide the silent one', () => {
        expect(
            silentSources([
                tag('WTG01.ActivePower', 'TurbineGateway', 'CommFailure'),
                tag('MET01.WindSpeed', 'MetMast', 'None'),
            ]),
        ).toEqual([{ source: 'TurbineGateway', devices: ['WTG01'] }]);
    });

    it('has nothing to report without tags', () => {
        expect(silentSources([])).toEqual([]);
    });
});
