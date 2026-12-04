const QUANTIZED_VERTEX_FORMAT = "quantized-v1";
const QUANTIZED_VERTEX_STRIDE = 20;
const QUANTIZED_GEOMETRY_FLAG = 1;

const quantizedVertexDecodeWGSL = `
struct QuantizedVertex {
    position: vec4<i32>,
    normal: vec4<f32>,
    uv: vec2<f32>,
};
fn decodeQuantizedPosition(value: vec4<i32>, offset: vec3<f32>, scale: vec3<f32>) -> vec3<f32> {
    return offset + clamp(vec3<f32>(value.xyz) / 32767.0, vec3<f32>(-1.0), vec3<f32>(1.0)) * scale;
}
fn decodeQuantizedNormal(value: vec4<f32>) -> vec3<f32> {
    return normalize(value.xyz);
}`;

class QuantizedVertexCodec {
    constructor(options = {}) { this.positionBits = 16; this.normalBits = 16; this.uvBits = 16; this.stride = QUANTIZED_VERTEX_STRIDE; this.clampUV = options.clampUV !== false; }
    array(value, name) { if (!value || value.length === undefined) throw new Error("QuantizedVertexCodec requires " + name); return value; }
    encode(attributes) {
        const positions = this.array(attributes.positions || attributes.position, "positions");
        if (positions.length % 3) throw new Error("Quantized positions must contain xyz triples");
        const count = positions.length / 3, normals = attributes.normals || attributes.normal || null, uvs = attributes.uvs || attributes.uv || null;
        if (normals && normals.length < count * 3) throw new Error("Quantized normals do not match position count");
        if (uvs && uvs.length < count * 2) throw new Error("Quantized UVs do not match position count");
        const minimum = [Infinity, Infinity, Infinity], maximum = [-Infinity, -Infinity, -Infinity];
        for (let vertex = 0; vertex < count; vertex++) for (let axis = 0; axis < 3; axis++) { const value = Number(positions[vertex * 3 + axis]); if (!Number.isFinite(value)) throw new Error("Quantized positions must be finite"); minimum[axis] = Math.min(minimum[axis], value); maximum[axis] = Math.max(maximum[axis], value); }
        const offset = minimum.map((value, axis) => (value + maximum[axis]) * 0.5), scale = minimum.map((value, axis) => Math.max((maximum[axis] - value) * 0.5, 1e-20));
        const bytes = new Uint8Array(count * this.stride), view = new DataView(bytes.buffer);
        for (let vertex = 0; vertex < count; vertex++) {
            const base = vertex * this.stride;
            for (let axis = 0; axis < 3; axis++) view.setInt16(base + axis * 2, Math.max(-32767, Math.min(32767, Math.round((positions[vertex * 3 + axis] - offset[axis]) / scale[axis] * 32767))), true);
            view.setInt16(base + 6, 0, true);
            let nx = normals ? Number(normals[vertex * 3]) : 0, ny = normals ? Number(normals[vertex * 3 + 1]) : 0, nz = normals ? Number(normals[vertex * 3 + 2]) : 1;
            const length = Math.hypot(nx, ny, nz) || 1; nx /= length; ny /= length; nz /= length;
            view.setInt16(base + 8, Math.round(Math.max(-1, Math.min(1, nx)) * 32767), true); view.setInt16(base + 10, Math.round(Math.max(-1, Math.min(1, ny)) * 32767), true); view.setInt16(base + 12, Math.round(Math.max(-1, Math.min(1, nz)) * 32767), true); view.setInt16(base + 14, 0, true);
            let u = uvs ? Number(uvs[vertex * 2]) : 0, v = uvs ? Number(uvs[vertex * 2 + 1]) : 0; if (this.clampUV) { u = Math.max(0, Math.min(1, u)); v = Math.max(0, Math.min(1, v)); }
            view.setUint16(base + 16, Math.round(Math.max(0, Math.min(1, u)) * 65535), true); view.setUint16(base + 18, Math.round(Math.max(0, Math.min(1, v)) * 65535), true);
        }
        return { bytes, vertexCount: count, stride: this.stride, format: QUANTIZED_VERTEX_FORMAT, offset: [...offset, 0], scale: [...scale, 1], bounds: { minimum, maximum }, sourceBytes: (positions.byteLength ?? positions.length * 4) + (normals ? (normals.byteLength ?? normals.length * 4) : 0) + (uvs ? (uvs.byteLength ?? uvs.length * 4) : 0), encodedBytes: bytes.byteLength };
    }
    decode(encoded) {
        const bytes = encoded.bytes || encoded, offset = encoded.offset || [0, 0, 0], scale = encoded.scale || [1, 1, 1], count = Math.floor(bytes.byteLength / this.stride), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), positions = new Float32Array(count * 3), normals = new Float32Array(count * 3), uvs = new Float32Array(count * 2);
        for (let vertex = 0; vertex < count; vertex++) { const base = vertex * this.stride; for (let axis = 0; axis < 3; axis++) { positions[vertex * 3 + axis] = offset[axis] + view.getInt16(base + axis * 2, true) / 32767 * scale[axis]; normals[vertex * 3 + axis] = view.getInt16(base + 8 + axis * 2, true) / 32767; } uvs[vertex * 2] = view.getUint16(base + 16, true) / 65535; uvs[vertex * 2 + 1] = view.getUint16(base + 18, true) / 65535; }
        return { positions, normals, uvs };
    }
}

export { QuantizedVertexCodec, QUANTIZED_VERTEX_FORMAT, QUANTIZED_VERTEX_STRIDE, QUANTIZED_GEOMETRY_FLAG, quantizedVertexDecodeWGSL };
