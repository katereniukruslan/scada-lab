import { iconAnalysis, iconBulb, iconCogwheel, iconDashboard } from '@siemens/ix-icons/icons';

/**
 * The icons the HMI uses, by what they mean on our screens, not by their name in the kit (ADR-0022).
 * Templates write `icon="diagnostics"`; only this table knows that the kit draws it with iX's `analysis`. Changing the kit, or
 * one picture, changes this table and no template. iX registers an icon under its key (`addIcons`, iX Icons 4).
 */
export const HMI_ICONS = {
    operations: iconDashboard,
    diagnostics: iconAnalysis,
    lab: iconBulb,
    system: iconCogwheel,
} satisfies Record<string, string>;

export type HmiIcon = keyof typeof HMI_ICONS;
