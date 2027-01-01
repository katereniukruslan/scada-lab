export const LOGIN_TEXTS = {
    login: 'Login',
    password: 'Password',
    logIn: 'Log in',
    missing: { login: 'Enter the login.', password: 'Enter the password.' },
    unconfirmed: 'The current session could not be verified.',
    tryingAgain: 'Trying again automatically.',
    mayNotRead: (name: string): string => `${name} is logged in but has no permission to see the plant.`,
};
