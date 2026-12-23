const legacyMigrations = [
    { name: "iblIrradiance", replacement: "IndirectLightingContext.diffuse", since: "10", removeIn: "12" },
    { name: "LegacySSRPass", replacement: "ScreenSpaceReflectionsPass", since: "10", removeIn: "12" },
    { name: "LegacyAOPass", replacement: "GTAOPass", since: "10", removeIn: "12" },
    { name: "LegacyWater", replacement: "FFTOcean", since: "10", removeIn: "12" },
    { name: "LegacyTAAPass", replacement: "TAAPass", since: "10", removeIn: "12" },
    { name: "LegacyShader", replacement: "PortableShaderProgram", since: "10", removeIn: "12" },
    { name: "LegacyProgressiveLightMap", replacement: "ProbeGridBaker", since: "10", removeIn: "12" },
    { name: "LightProbe", replacement: "IndirectLightingContext", since: "10", removeIn: "12" }
];

function installLegacyMigrations(registry) {
    for (var index = 0; index < legacyMigrations.length; index++) registry.register(legacyMigrations[index].name, legacyMigrations[index]);
    return registry;
}

function resolveMigrationTarget(target, path) {
    var parts = path.split("."), value = target;
    for (var index = 0; index < parts.length && value !== undefined && value !== null; index++) value = value[parts[index]];
    return value;
}

function instrumentLegacyEntryPoints(target, registry, options) {
    if (!target || !registry || typeof registry.use !== "function") throw new Error("Legacy entry-point instrumentation requires a target and registry");
    options = options || {};
    var migrations = options.migrations || legacyMigrations, installed = [];
    for (var index = 0; index < migrations.length; index++) {
        var migration = migrations[index], existing = Object.getOwnPropertyDescriptor(target, migration.name), replacement = resolveMigrationTarget(target, migration.replacement);
        if (existing && existing.configurable === false) continue;
        if (replacement === undefined && !existing) continue;
        Object.defineProperty(target, migration.name, { configurable: true, enumerable: options.enumerable !== false, get: function(entry, descriptor, value) { return function() { registry.use(entry.name, { entryPoint: true }); if (descriptor && descriptor.get) return descriptor.get.call(target); if (descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")) return descriptor.value; return value; }; }(migration, existing, replacement), set: function(entry) { return function(value) { registry.use(entry.name, { entryPoint: true, assignment: true }); Object.defineProperty(target, entry.name, { configurable: true, enumerable: true, writable: true, value: value }); }; }(migration) });
        installed.push(migration.name);
    }
    return { target: target, installed: installed, uninstall: function() { for (var index = 0; index < installed.length; index++) delete target[installed[index]]; } };
}

export { installLegacyMigrations, instrumentLegacyEntryPoints, legacyMigrations, resolveMigrationTarget };
