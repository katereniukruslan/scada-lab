import { HttpContextToken, HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject, InjectionToken } from '@angular/core';

import { Subject, tap } from 'rxjs';

export const UNAUTHORIZED = 401;
export const EXPECTS_UNAUTHORIZED = new HttpContextToken(() => false);
export const UNAUTHORIZED_REQUESTS = new InjectionToken('UnauthorizedRequests', { factory: () => new Subject<void>() });

export const unauthorizedInterceptor: HttpInterceptorFn = (request, next) => {
    if (request.context.get(EXPECTS_UNAUTHORIZED)) {
        return next(request);
    }
    const unauthorizedRequests = inject(UNAUTHORIZED_REQUESTS);

    return next(request).pipe(
        tap({
            error: (error: unknown) => {
                if (error instanceof HttpErrorResponse && error.status === UNAUTHORIZED) {
                    unauthorizedRequests.next();
                }
            },
        }),
    );
};
