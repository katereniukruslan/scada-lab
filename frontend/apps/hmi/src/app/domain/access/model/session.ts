export type Permission = 'plant.read' | 'alarms.acknowledge';

export interface Session {
    readonly name: string;
    readonly permissions: readonly string[];
}

export interface Credentials {
    readonly login: string;
    readonly password: string;
}
