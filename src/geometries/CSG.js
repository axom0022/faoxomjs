import { Geometry } from "./Geometry.js";

const EPSILON = 1e-5;

class CSGVector {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    clone() { return new CSGVector(this.x, this.y, this.z); }
    plus(v) { return new CSGVector(this.x + v.x, this.y + v.y, this.z + v.z); }
    minus(v) { return new CSGVector(this.x - v.x, this.y - v.y, this.z - v.z); }
    times(s) { return new CSGVector(this.x * s, this.y * s, this.z * s); }
    dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
    cross(v) { return new CSGVector(this.y * v.z - this.z * v.y, this.z * v.x - this.x * v.z, this.x * v.y - this.y * v.x); }
    unit() { const length = Math.sqrt(this.dot(this)) || 1; return this.times(1 / length); }
    lerp(v, t) { return this.plus(v.minus(this).times(t)); }
}

class CSGVertex {
    constructor(position, normal, uv = null) { this.position = position; this.normal = normal; this.uv = uv; }
    clone() { return new CSGVertex(this.position.clone(), this.normal.clone(), this.uv && this.uv.slice()); }
    flip() { this.normal = this.normal.times(-1); }
    interpolate(other, t) {
        const uv = this.uv && other.uv ? [ this.uv[0] + (other.uv[0] - this.uv[0]) * t, this.uv[1] + (other.uv[1] - this.uv[1]) * t ] : null;
        return new CSGVertex(this.position.lerp(other.position, t), this.normal.lerp(other.normal, t).unit(), uv);
    }
}

class CSGPlane {
    constructor(normal, w) { this.normal = normal; this.w = w; }
    clone() { return new CSGPlane(this.normal.clone(), this.w); }
    flip() { this.normal = this.normal.times(-1); this.w = -this.w; }
    static fromPoints(a, b, c) { const normal = b.minus(a).cross(c.minus(a)).unit(); return new CSGPlane(normal, normal.dot(a)); }
    splitPolygon(polygon, coplanarFront, coplanarBack, front, back) {
        const COPLANAR = 0, FRONT = 1, BACK = 2, SPANNING = 3;
        let polygonType = 0;
        const types = polygon.vertices.map(vertex => {
            const t = this.normal.dot(vertex.position) - this.w;
            const type = t < -EPSILON ? BACK : t > EPSILON ? FRONT : COPLANAR;
            polygonType |= type;
            return type;
        });
        if (polygonType === COPLANAR) (this.normal.dot(polygon.plane.normal) > 0 ? coplanarFront : coplanarBack).push(polygon);
        else if (polygonType === FRONT) front.push(polygon);
        else if (polygonType === BACK) back.push(polygon);
        else if (polygonType === SPANNING) {
            const f = [], b = [];
            for (let i = 0; i < polygon.vertices.length; i++) {
                const j = (i + 1) % polygon.vertices.length, ti = types[i], tj = types[j], vi = polygon.vertices[i], vj = polygon.vertices[j];
                if (ti !== BACK) f.push(vi);
                if (ti !== FRONT) b.push(ti !== BACK ? vi.clone() : vi);
                if ((ti | tj) === SPANNING) {
                    const denominator = this.normal.dot(vj.position.minus(vi.position));
                    const t = Math.abs(denominator) < EPSILON ? 0 : (this.w - this.normal.dot(vi.position)) / denominator;
                    const vertex = vi.interpolate(vj, t);
                    f.push(vertex); b.push(vertex.clone());
                }
            }
            if (f.length >= 3) front.push(new CSGPolygon(f, polygon.shared));
            if (b.length >= 3) back.push(new CSGPolygon(b, polygon.shared));
        }
    }
}

class CSGPolygon {
    constructor(vertices, shared = 0) { this.vertices = vertices; this.shared = shared; this.plane = CSGPlane.fromPoints(vertices[0].position, vertices[1].position, vertices[2].position); }
    clone() { return new CSGPolygon(this.vertices.map(vertex => vertex.clone()), this.shared); }
    flip() { this.vertices.reverse().forEach(vertex => vertex.flip()); this.plane.flip(); }
}

class CSGNode {
    constructor(polygons) { this.plane = null; this.front = null; this.back = null; this.polygons = []; if (polygons) this.build(polygons); }
    clone() { const node = new CSGNode; node.plane = this.plane && this.plane.clone(); node.front = this.front && this.front.clone(); node.back = this.back && this.back.clone(); node.polygons = this.polygons.map(polygon => polygon.clone()); return node; }
    invert() { for (const polygon of this.polygons) polygon.flip(); if (this.plane) this.plane.flip(); if (this.front) this.front.invert(); if (this.back) this.back.invert(); const front = this.front; this.front = this.back; this.back = front; }
    clipPolygons(polygons) {
        if (!this.plane) return polygons.slice();
        let front = [], back = [];
        for (const polygon of polygons) this.plane.splitPolygon(polygon, front, back, front, back);
        if (this.front) front = this.front.clipPolygons(front);
        if (this.back) back = this.back.clipPolygons(back); else back = [];
        return front.concat(back);
    }
    clipTo(node) { this.polygons = node.clipPolygons(this.polygons); if (this.front) this.front.clipTo(node); if (this.back) this.back.clipTo(node); }
    allPolygons() { let polygons = this.polygons.slice(); if (this.front) polygons = polygons.concat(this.front.allPolygons()); if (this.back) polygons = polygons.concat(this.back.allPolygons()); return polygons; }
    build(polygons) {
        if (!polygons.length) return;
        if (!this.plane) this.plane = polygons[0].plane.clone();
        const front = [], back = [];
        for (const polygon of polygons) this.plane.splitPolygon(polygon, this.polygons, this.polygons, front, back);
        if (front.length) { if (!this.front) this.front = new CSGNode; this.front.build(front); }
        if (back.length) { if (!this.back) this.back = new CSGNode; this.back.build(back); }
    }
}

function materialForTriangle(geometry, offset) {
    for (const group of geometry.groups || []) if (offset >= group.start && offset < group.start + group.count) return group.materialIndex || 0;
    return 0;
}

function geometryInput(input) {
    if (!input) throw new Error("CSG requires a geometry or mesh");
    const source = input.geometry || input;
    if (!source.attributes || !source.attributes.position) throw new Error("CSG input requires a position attribute");
    const geometry = source.clone ? source.clone() : source;
    if (input.geometry) {
        if (typeof input.updateMatrixWorld === "function") input.updateMatrixWorld(true);
        const matrix = input.matrixWorld || input.matrix;
        if (matrix && typeof geometry.applyMatrix4 === "function") geometry.applyMatrix4(matrix);
    }
    return geometry;
}

class CSG {
    constructor(polygons = []) { this.polygons = polygons; }
    clone() { return new CSG(this.polygons.map(polygon => polygon.clone())); }
    toPolygons() { return this.polygons; }
    union(other) {
        const a = new CSGNode(this.clone().polygons), b = new CSGNode(CSG.from(other).clone().polygons);
        a.clipTo(b); b.clipTo(a); b.invert(); b.clipTo(a); b.invert(); a.build(b.allPolygons());
        return new CSG(a.allPolygons());
    }
    subtract(other) {
        const a = new CSGNode(this.clone().polygons), b = new CSGNode(CSG.from(other).clone().polygons);
        a.invert(); a.clipTo(b); b.clipTo(a); b.invert(); b.clipTo(a); b.invert(); a.build(b.allPolygons()); a.invert();
        return new CSG(a.allPolygons());
    }
    intersect(other) {
        const a = new CSGNode(this.clone().polygons), b = new CSGNode(CSG.from(other).clone().polygons);
        a.invert(); b.clipTo(a); b.invert(); a.clipTo(b); b.clipTo(a); a.build(b.allPolygons()); a.invert();
        return new CSG(a.allPolygons());
    }
    inverse() { const csg = this.clone(); for (const polygon of csg.polygons) polygon.flip(); return csg; }
    toGeometry(options = {}) {
        const positions = [], normals = [], uvs = [], groups = [];
        let offset = 0, currentMaterial = null, currentGroup = null;
        for (const polygon of this.polygons) {
            for (let i = 2; i < polygon.vertices.length; i++) {
                const triangle = [ polygon.vertices[0], polygon.vertices[i - 1], polygon.vertices[i] ];
                if (polygon.shared !== currentMaterial) {
                    currentMaterial = polygon.shared;
                    currentGroup = { start: offset, count: 0, materialIndex: currentMaterial };
                    groups.push(currentGroup);
                }
                for (const vertex of triangle) {
                    positions.push(vertex.position.x, vertex.position.y, vertex.position.z);
                    normals.push(vertex.normal.x, vertex.normal.y, vertex.normal.z);
                    uvs.push(vertex.uv ? vertex.uv[0] : 0, vertex.uv ? vertex.uv[1] : 0);
                    offset++;
                    currentGroup.count++;
                }
            }
        }
        const geometry = new Geometry;
        geometry.setAttribute("position", new Float32Array(positions), 3);
        geometry.setAttribute("normal", new Float32Array(normals), 3);
        if (options.uv !== false) geometry.setAttribute("uv", new Float32Array(uvs), 2);
        geometry.groups = groups;
        geometry.computeBounds();
        geometry.userData.csg = { polygons: this.polygons.length, triangles: positions.length / 9, epsilon: EPSILON };
        return geometry;
    }
    static from(input) { return input instanceof CSG ? input : CSG.fromGeometry(input); }
    static fromGeometry(input) {
        const geometry = geometryInput(input), position = geometry.attributes.position, normal = geometry.attributes.normal, uv = geometry.attributes.uv, index = geometry.index;
        const count = index ? index.length : Math.floor(position.array.length / position.itemSize), polygons = [];
        const read = (attribute, vertex, component) => attribute.array[vertex * attribute.itemSize + component] || 0;
        for (let offset = 0; offset + 2 < count; offset += 3) {
            const ids = [ index ? index[offset] : offset, index ? index[offset + 1] : offset + 1, index ? index[offset + 2] : offset + 2 ];
            const points = ids.map(id => new CSGVector(read(position, id, 0), read(position, id, 1), read(position, id, 2)));
            const faceCross = points[1].minus(points[0]).cross(points[2].minus(points[0]));
            if (faceCross.dot(faceCross) < EPSILON * EPSILON) continue;
            const faceNormal = faceCross.unit();
            const vertices = ids.map((id, i) => new CSGVertex(points[i], normal ? new CSGVector(read(normal, id, 0), read(normal, id, 1), read(normal, id, 2)).unit() : faceNormal.clone(), uv ? [ read(uv, id, 0), read(uv, id, 1) ] : null));
            polygons.push(new CSGPolygon(vertices, materialForTriangle(geometry, offset)));
        }
        return new CSG(polygons);
    }
    static union(a, b, options) { return CSG.from(a).union(b).toGeometry(options); }
    static subtract(a, b, options) { return CSG.from(a).subtract(b).toGeometry(options); }
    static intersect(a, b, options) { return CSG.from(a).intersect(b).toGeometry(options); }
}

const CSG_EPSILON = EPSILON;

export { CSG, CSG_EPSILON };
