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

function installLegacyMigrations(registry) { for (var index = 0; index < legacyMigrations.length; index++) registry.register(legacyMigrations[index].name, legacyMigrations[index]); return registry; }

export { installLegacyMigrations, legacyMigrations };
