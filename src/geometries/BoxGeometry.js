import { BufferAttribute } from "../core/BufferAttribute.js";
import { Box3 } from "../math/Box3.js";
import { Sphere } from "../math/Sphere.js";
import { Vector3 } from "../math/Vector3.js";
import { faoxomvalue } from "../math/faoxomvalue.js";
import { Geometry } from "./Geometry.js";

class BoxGeometry extends Geometry {
    constructor(width, height, depth, widthSegments, heightSegments, depthSegments) {
        super();
        width = faoxomvalue(width, 1);
        height = faoxomvalue(height, 1);
        depth = faoxomvalue(depth, 1);
        widthSegments = Math.max(1, Math.floor(faoxomvalue(widthSegments, 1)));
        heightSegments = Math.max(1, Math.floor(faoxomvalue(heightSegments, 1)));
        depthSegments = Math.max(1, Math.floor(faoxomvalue(depthSegments, 1)));
        var vertexCount = 2 * ((depthSegments + 1) * (heightSegments + 1) + (widthSegments + 1) * (depthSegments + 1) + (widthSegments + 1) * (heightSegments + 1));
        var indexCount = 12 * (depthSegments * heightSegments + widthSegments * depthSegments + widthSegments * heightSegments);
        var positions = new Float32Array(vertexCount * 3);
        var normals = new Float32Array(vertexCount * 3);
        var uvs = new Float32Array(vertexCount * 2);
        var indices = vertexCount > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
        var vertexOffset = 0, positionOffset = 0, uvOffset = 0, indexOffset = 0, groups = [];
        function buildPlane(u, v, w, uDirection, vDirection, planeWidth, planeHeight, planeDepth, gridX, gridY) {
            var segmentWidth = planeWidth / gridX, segmentHeight = planeHeight / gridY, widthHalf = planeWidth / 2, heightHalf = planeHeight / 2, depthHalf = planeDepth / 2, row = gridX + 1, baseVertex = vertexOffset;
            for (var iy = 0; iy <= gridY; iy++) {
                var y = iy * segmentHeight - heightHalf;
                for (var ix = 0; ix <= gridX; ix++) {
                    var x = ix * segmentWidth - widthHalf;
                    var px = 0, py = 0, pz = 0;
                    if (u === 0) px = x * uDirection; else if (u === 1) py = x * uDirection; else pz = x * uDirection;
                    if (v === 0) px = y * vDirection; else if (v === 1) py = y * vDirection; else pz = y * vDirection;
                    if (w === 0) px = depthHalf; else if (w === 1) py = depthHalf; else pz = depthHalf;
                    positions[positionOffset] = px; positions[positionOffset + 1] = py; positions[positionOffset + 2] = pz;
                    normals[positionOffset] = w === 0 ? (planeDepth > 0 ? 1 : -1) : 0;
                    normals[positionOffset + 1] = w === 1 ? (planeDepth > 0 ? 1 : -1) : 0;
                    normals[positionOffset + 2] = w === 2 ? (planeDepth > 0 ? 1 : -1) : 0;
                    positionOffset += 3;
                    uvs[uvOffset++] = ix / gridX;
                    uvs[uvOffset++] = 1 - iy / gridY;
                    vertexOffset++;
                }
            }
            var groupStart = indexOffset;
            for (var iy = 0; iy < gridY; iy++) for (var ix = 0; ix < gridX; ix++) {
                var a = baseVertex + ix + row * iy, b = baseVertex + ix + row * (iy + 1), c = baseVertex + ix + 1 + row * (iy + 1), d = baseVertex + ix + 1 + row * iy;
                indices[indexOffset++] = a; indices[indexOffset++] = b; indices[indexOffset++] = d;
                indices[indexOffset++] = b; indices[indexOffset++] = c; indices[indexOffset++] = d;
            }
            groups.push({ start: groupStart, count: indexOffset - groupStart, materialIndex: groups.length });
        }
        buildPlane(2, 1, 0, -1, -1, depth, height, width, depthSegments, heightSegments);
        buildPlane(2, 1, 0, 1, -1, depth, height, -width, depthSegments, heightSegments);
        buildPlane(0, 2, 1, 1, 1, width, depth, height, widthSegments, depthSegments);
        buildPlane(0, 2, 1, 1, -1, width, depth, -height, widthSegments, depthSegments);
        buildPlane(0, 1, 2, 1, -1, width, height, depth, widthSegments, heightSegments);
        buildPlane(0, 1, 2, -1, -1, width, height, -depth, widthSegments, heightSegments);
        this.type = "BoxGeometry";
        this.attributes.position = new BufferAttribute(positions, 3);
        this.attributes.normal = new BufferAttribute(normals, 3);
        this.attributes.uv = new BufferAttribute(uvs, 2);
        this.index = indices;
        this.groups = groups;
        this.parameters = { width, height, depth, widthSegments, heightSegments, depthSegments };
        var halfWidth = Math.abs(width) / 2, halfHeight = Math.abs(height) / 2, halfDepth = Math.abs(depth) / 2;
        this.boundingBox = new Box3(new Vector3(-halfWidth, -halfHeight, -halfDepth), new Vector3(halfWidth, halfHeight, halfDepth));
        this.boundingSphere = new Sphere(new Vector3, Math.hypot(halfWidth, halfHeight, halfDepth));
    }
}

export { BoxGeometry };
