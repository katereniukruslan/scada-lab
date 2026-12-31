export type Permission = 'plant.read' | 'alarms.acknowledge';

export interface Session {
    readonly name: string;
    readonly permissions: readonly Permission[];
}

export interface Credentials {
    readonly login: string;
    readonly password: string;
}
