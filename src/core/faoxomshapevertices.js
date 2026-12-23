import { Vector3 } from "../math/index.js";

import { faoxomshapeextents } from "./faoxomshapeextents.js";

function faoxomshapevertices(zafxa) {
    if (zafxa.vertices && zafxa.vertices.length) return zafxa.vertices;
    var key, zafxb;
    if (zafxa.size) {
        key = zafxa.size.x + ":" + zafxa.size.y + ":" + zafxa.size.z;
        if (zafxa._primitiveVertexCache && zafxa._primitiveVertexCacheKey === key) return zafxa._primitiveVertexCache;
        zafxb = new Vector3(zafxa.size.x * .5, zafxa.size.y * .5, zafxa.size.z * .5);
    } else {
        zafxb = faoxomshapeextents(zafxa);
        key = zafxb.x + ":" + zafxb.y + ":" + zafxb.z;
        if (zafxa._primitiveVertexCache && zafxa._primitiveVertexCacheKey === key) return zafxa._primitiveVertexCache;
    }
    var vertices = [ new Vector3(-zafxb.x, -zafxb.y, -zafxb.z), new Vector3(zafxb.x, -zafxb.y, -zafxb.z), new Vector3(-zafxb.x, zafxb.y, -zafxb.z), new Vector3(zafxb.x, zafxb.y, -zafxb.z), new Vector3(-zafxb.x, -zafxb.y, zafxb.z), new Vector3(zafxb.x, -zafxb.y, zafxb.z), new Vector3(-zafxb.x, zafxb.y, zafxb.z), new Vector3(zafxb.x, zafxb.y, zafxb.z) ];
    zafxa._primitiveVertexCacheKey = key;
    zafxa._primitiveVertexCache = vertices;
    return vertices;
}

export { faoxomshapevertices };
