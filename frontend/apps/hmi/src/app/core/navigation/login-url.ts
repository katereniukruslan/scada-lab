import type { ParamMap, Router, UrlTree } from '@angular/router';

export const LOGIN_PATH = 'login';
const RETURN_URL = 'returnUrl';

function create(router: Router, returnTo: string): UrlTree {
    return router.createUrlTree([`/${LOGIN_PATH}`], { queryParams: { [RETURN_URL]: returnTo } });
}

function matches(url: string): boolean {
    return url.split(/[?#;]/, 1)[0] === `/${LOGIN_PATH}`;
}

function returnUrl(params: ParamMap): string {
    const url = params.get(RETURN_URL) ?? '/';

    return /^\/(?![/\\])/.test(url) && !matches(url) ? url : '/';
}

export const loginUrl = { create, matches, returnUrl };
