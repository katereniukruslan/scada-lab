export const PRODUCT_NAME = 'ScadaLab HMI';
export const PLANT_NAME = 'Wind farm';

export interface ScreenInfo {
    readonly title: string;
    readonly description: string | null;
    readonly category: ScreenCategory | null; // thing to rename to layer
}

export type ScreenCategory = 'Operations' | 'Diagnostics' | 'Lab' | 'System';
export const SCREEN_CATEGORIES: readonly ScreenCategory[] = ['Operations', 'Diagnostics', 'Lab', 'System'];

export const DESCRIPTION = 'description';
export const CATEGORY = 'category';
