import { qualityReasonText } from './quality-reason-text';

describe('qualityReasonText', () => {
  it('says nothing for a good value', () => {
    expect(qualityReasonText('None')).toBe('');
  });

  it('tells a lost link from a value not polled yet', () => {
    expect(qualityReasonText('CommFailure')).not.toBe(qualityReasonText('NoDataYet'));
  });
});
