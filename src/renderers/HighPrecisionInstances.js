function enableHighPrecisionInstances(mesh) {
    if (!mesh || !Number.isFinite(mesh.count)) throw new Error("High-precision instances require an InstancedMesh");
    var source = mesh.instanceMatrix64 || mesh.instanceMatrices || mesh.instanceMatrix && mesh.instanceMatrix.array, length = Math.max(0, mesh.count | 0) * 16;
    if (!mesh.instanceMatrix64 || mesh.instanceMatrix64.length !== length) { var data = new Float64Array(length); if (source) for (var index = 0; index < Math.min(length, source.length); index++) data[index] = source[index]; mesh.instanceMatrix64 = data; }
    return mesh;
}

function setHighPrecisionMatrixAt(mesh, index, matrix) {
    enableHighPrecisionInstances(mesh);
    if (index < 0 || index >= mesh.count) throw new RangeError("Instance index is out of range");
    var elements = matrix && matrix.elements ? matrix.elements : matrix;
    if (!elements || elements.length < 16) throw new Error("Instance matrix requires sixteen values");
    mesh.instanceMatrix64.set(elements, index * 16);
    var compatibility = mesh.instanceMatrices || mesh.instanceMatrix && mesh.instanceMatrix.array;
    if (compatibility && compatibility.set) compatibility.set(elements, index * 16);
    mesh.instanceNeedsUpdate = true;
    if (mesh.instanceMatrix) mesh.instanceMatrix.needsUpdate = true;
    return mesh;
}

function getHighPrecisionMatrixAt(mesh, index, target) {
    if (!mesh || !mesh.instanceMatrix64) throw new Error("High-precision instances are not enabled");
    if (index < 0 || index >= mesh.count) throw new RangeError("Instance index is out of range");
    if (target && target.fromArray) return target.fromArray(mesh.instanceMatrix64, index * 16);
    var values = mesh.instanceMatrix64.slice(index * 16, index * 16 + 16);
    if (target && target.set) { target.set(values); return target; }
    return values;
}

export { enableHighPrecisionInstances, getHighPrecisionMatrixAt, setHighPrecisionMatrixAt };
