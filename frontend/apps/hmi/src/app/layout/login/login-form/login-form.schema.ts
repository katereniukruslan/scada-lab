import * as z from 'zod/mini';

import { LOGIN_TEXTS } from '../login.texts';

const { missing } = LOGIN_TEXTS;

export const loginFormSchema = z.object({
    login: z.string().check(z.trim(), z.minLength(1, missing.login)),
    password: z.string().check(z.minLength(1, missing.password)),
});
