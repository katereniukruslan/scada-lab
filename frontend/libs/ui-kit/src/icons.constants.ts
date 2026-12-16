import { iconAnalysis, iconBulb, iconCogwheel, iconDashboard } from '@siemens/ix-icons/icons';

export const HMI_ICONS = {
    operations: iconDashboard,
    diagnostics: iconAnalysis,
    lab: iconBulb,
    system: iconCogwheel,
} satisfies Record<string, string>;

export type HmiIcon = keyof typeof HMI_ICONS;
