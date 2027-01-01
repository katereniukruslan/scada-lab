import { HttpErrorResponse } from '@angular/common/http';

export interface LabCommandIssue {
    readonly id: string;
    readonly outcome: 'rejected' | 'unknown';
}

export function labCommandIssue(id: string, error: unknown): LabCommandIssue {
    // LabEndpoints checks input and turbine existence before dispatch. A 502 can mean a lost reply.
    const rejected = error instanceof HttpErrorResponse && (error.status === 400 || error.status === 404);

    return { id, outcome: rejected ? 'rejected' : 'unknown' };
}
