const ShaderChunk = {
    common: "",
    uv_pars_vertex: "",
    uv_vertex: "",
    color_pars_vertex: "",
    color_vertex: "",
    normal_pars_vertex: "",
    beginnormal_vertex: "",
    defaultnormal_vertex: "",
    begin_vertex: "",
    project_vertex: "",
    worldpos_vertex: "",
    uv_pars_fragment: "",
    color_pars_fragment: "",
    color_fragment: "",
    map_pars_fragment: "",
    map_fragment: "",
    normal_pars_fragment: "",
    normal_fragment_begin: "",
    lights_pars_begin: "",
    lights_fragment_begin: "",
    lights_fragment_end: "",
    output_fragment: "",
    tonemapping_fragment: "",
    colorspace_fragment: "",
    fog_pars_fragment: "",
    fog_fragment: ""
};

function resolveShaderIncludes(source, chunks = ShaderChunk) {
    const pattern = /^[ \t]*#include +<([\w\d./_-]+)>/gm;
    const expand = (text, stack) => String(text || "").replace(pattern, (match, name) => {
        if (!Object.prototype.hasOwnProperty.call(chunks, name)) throw new Error("Unknown shader chunk <" + name + ">");
        if (stack.includes(name)) throw new Error("Circular shader chunk include: " + stack.concat(name).join(" -> "));
        return expand(chunks[name], stack.concat(name));
    });
    return expand(source, []);
}

export { ShaderChunk, resolveShaderIncludes };
