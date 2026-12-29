import { HttpContext, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { catchError, of, throwError, type Observable } from 'rxjs';

import { AccessService } from '@scadalab/api/access';

import type { Credentials, Session } from '../model/session';
import { EXPECTS_UNAUTHORIZED, UNAUTHORIZED } from './unauthorized';

/** The session itself is in a cookie that no script can read: here is only what the server says about it. */
@Injectable()
export class AccessApi {
    private readonly client = inject(AccessService);

    /** `null`: nobody is logged in. For this question 401 is an answer, not a failure. */
    public getSession(): Observable<Session | null> {
        return this.client
            .getSession('body', false, expectsUnauthorized())
            .pipe(
                catchError((error: unknown) =>
                    error instanceof HttpErrorResponse && error.status === UNAUTHORIZED
                        ? of(null)
                        : throwError(() => error),
                ),
            );
    }

    /** Also over somebody who is logged in: the server ends that session. 401: the login or the password is wrong. */
    public logIn({ login, password }: Credentials): Observable<Session> {
        return this.client.logIn({ login, password }, 'body', false, expectsUnauthorized());
    }

    public logOut(): Observable<unknown> {
        return this.client.logOut();
    }
}

function expectsUnauthorized() {
    return { context: new HttpContext().set(EXPECTS_UNAUTHORIZED, true) };
}
