import { convertToParamMap } from '@angular/router';

import { returnUrlOf } from './login-address';

describe('returnUrlOf', () => {
    it.each([
        ['/trends?tag=WTG01.ActivePower', '/trends?tag=WTG01.ActivePower'],
        [undefined, '/'],
        ['https://example.com', '/'],
        ['//example.com', '/'],
        ['/\\example.com', '/'],
        ['/login?returnUrl=%2Flogin', '/'],
    ])('takes %s as %s', (returnUrl, expected) => {
        expect(returnUrlOf(convertToParamMap({ returnUrl }))).toBe(expected);
    });
});
