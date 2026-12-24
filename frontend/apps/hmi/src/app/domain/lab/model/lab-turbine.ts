export interface LabTurbine {
    readonly id: string;
    readonly reachable: boolean;
    readonly offline: boolean;
    readonly windSpeedMs: number | null;
    readonly windHeldMs: number | null;
    readonly powerPercent: number | null;
}
