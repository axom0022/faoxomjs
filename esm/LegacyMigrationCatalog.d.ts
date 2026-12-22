export const legacyMigrations: Array<{ name: string; replacement: string; since: string; removeIn: string }>;
export function installLegacyMigrations<T>(registry: T): T;
