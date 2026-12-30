import { HttpContext, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { catchError, of, throwError, type Observable } from 'rxjs';

import { AccessService } from '@scadalab/api/access';

import type { Credentials, Session } from '../model/session';
import { EXPECTS_UNAUTHORIZED, UNAUTHORIZED } from './unauthorized';

@Injectable()
export class AccessApi {
    private readonly client = inject(AccessService);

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
