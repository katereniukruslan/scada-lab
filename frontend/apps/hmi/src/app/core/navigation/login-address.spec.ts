import { convertToParamMap } from '@angular/router';

import { loginAddress } from './login-address';

describe('loginAddress.returnUrl', () => {
    it.each([
        ['/trends?tag=WTG01.ActivePower', '/trends?tag=WTG01.ActivePower'],
        [undefined, '/'],
        ['https://example.com', '/'],
        ['//example.com', '/'],
        ['/\\example.com', '/'],
        ['/login?returnUrl=%2Flogin', '/'],
    ])('takes %s as %s', (returnUrl, expected) => {
        expect(loginAddress.returnUrl(convertToParamMap({ returnUrl }))).toBe(expected);
    });
});
