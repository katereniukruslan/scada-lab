export const PRODUCT_NAME = 'ScadaLab HMI';

export interface ScreenInfo {
    readonly title: string;
    readonly description: string | null;
    readonly category: ScreenCategory | null;
}

export type ScreenCategory = 'Operations' | 'Diagnostics' | 'Lab' | 'System';
export const SCREEN_CATEGORIES: readonly ScreenCategory[] = ['Operations', 'Diagnostics', 'Lab', 'System'];

export const DESCRIPTION = 'description';
export const CATEGORY = 'category';
