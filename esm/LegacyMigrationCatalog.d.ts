export interface LegacyMigration {
    name: string;
    replacement: string;
    since: string;
    removeIn: string;
}

export const legacyMigrations: LegacyMigration[];
export function installLegacyMigrations<T>(registry: T): T;
export function resolveMigrationTarget(target: any, path: string): any;
export function instrumentLegacyEntryPoints(target: any, registry: { use(name: string, data?: any): any }, options?: { migrations?: LegacyMigration[]; enumerable?: boolean }): { target: any; installed: string[]; uninstall(): void };
