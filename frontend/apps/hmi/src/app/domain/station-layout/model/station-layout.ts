export interface WindTurbine {
    readonly id: string;
    readonly ratedPowerKw: number;
    readonly maxPowerKw: number;
}

export interface Feeder {
    readonly id: string;
    readonly turbines: readonly WindTurbine[];
}

export interface StationLayout {
    readonly feeders: readonly Feeder[];
}
