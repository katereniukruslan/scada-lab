import type { ParamMap, Router, UrlTree } from '@angular/router';

export const LOGIN_PATH = 'login';
const RETURN_URL = 'returnUrl';

export function loginAddress(router: Router, returnUrl: string): UrlTree {
    return router.createUrlTree([`/${LOGIN_PATH}`], { queryParams: { [RETURN_URL]: returnUrl } });
}

export function isLoginAddress(url: string): boolean {
    return url.split(/[?#;]/, 1)[0] === `/${LOGIN_PATH}`;
}

/** Where to go after the login. Anybody can write a link: only a path of this application counts. */
export function returnUrlOf(params: ParamMap): string {
    const url = params.get(RETURN_URL) ?? '/';

    return /^\/(?![/\\])/.test(url) && !isLoginAddress(url) ? url : '/';
}
