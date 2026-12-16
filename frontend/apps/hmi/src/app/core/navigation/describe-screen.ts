import type { Route } from '@angular/router';

import { CATEGORY, DESCRIPTION, type ScreenCategory } from './screen';

export function describeScreen(screen: {
    title: string;
    description: string;
    category: ScreenCategory;
}): Pick<Route, 'title' | 'data'> {
    return { title: screen.title, data: { [DESCRIPTION]: screen.description, [CATEGORY]: screen.category } };
}
