import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import { firstValueFrom, throwError } from 'rxjs';

import { AccessService } from '@scadalab/api/access';

import { AccessApi } from './access.api';

function answerWith(status: number): AccessApi {
    const getSession = () => throwError(() => new HttpErrorResponse({ status }));
    TestBed.configureTestingModule({
        providers: [AccessApi, { provide: AccessService, useValue: { getSession } }],
    });

    return TestBed.inject(AccessApi);
}

describe('AccessApi', () => {
    it('takes 401 for the answer "nobody is logged in"', async () => {
        expect(await firstValueFrom(answerWith(401).getSession())).toBeNull();
    });

    it('does not take a broken server for "nobody is logged in"', async () => {
        await expect(firstValueFrom(answerWith(500).getSession())).rejects.toBeInstanceOf(HttpErrorResponse);
    });
});
