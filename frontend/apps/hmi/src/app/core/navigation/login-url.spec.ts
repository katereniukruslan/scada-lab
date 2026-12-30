import { convertToParamMap } from '@angular/router';

import { loginUrl } from './login-url';

describe('loginUrl.returnUrl', () => {
    it.each([
        ['/trends?tag=WTG01.ActivePower', '/trends?tag=WTG01.ActivePower'],
        [undefined, '/'],
        ['https://example.com', '/'],
        ['//example.com', '/'],
        ['/\\example.com', '/'],
        ['/login?returnUrl=%2Flogin', '/'],
    ])('takes %s as %s', (returnUrl, expected) => {
        expect(loginUrl.returnUrl(convertToParamMap({ returnUrl }))).toBe(expected);
    });
});
