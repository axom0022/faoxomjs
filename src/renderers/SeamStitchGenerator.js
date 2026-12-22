class SeamStitchGenerator {
    constructor(options) { options = options || {}; this.positionTolerance = Math.max(1e-12, Number(options.positionTolerance || 1e-6)); this.uvTolerance = Math.max(1e-12, Number(options.uvTolerance || 1e-6)); }
    generate(geometry, options) {
        options = options || {};
        var positions = geometry && geometry.attributes && geometry.attributes.position, uvs = geometry && geometry.attributes && geometry.attributes.uv;
        if (!positions || !positions.array || !uvs || !uvs.array) throw new Error("SeamStitchGenerator requires position and uv attributes");
        var positionTolerance = Math.max(1e-12, Number(options.positionTolerance || this.positionTolerance)), uvTolerance = Math.max(1e-12, Number(options.uvTolerance || this.uvTolerance));
        var positionSize = positions.itemSize || 3, uvSize = uvs.itemSize || 2, count = Math.min(Math.floor(positions.array.length / positionSize), Math.floor(uvs.array.length / uvSize)), buckets = new Map;
        for (var index = 0; index < count; index++) {
            var offset = index * positionSize, key = Math.round(positions.array[offset] / positionTolerance) + ":" + Math.round(positions.array[offset + 1] / positionTolerance) + ":" + Math.round(positions.array[offset + 2] / positionTolerance);
            if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push(index);
        }
        var groups = [], pairs = [];
        buckets.forEach(function(indices) {
            if (indices.length < 2) return;
            var seamIndices = new Set;
            for (var first = 0; first < indices.length; first++) for (var second = first + 1; second < indices.length; second++) {
                var firstOffset = indices[first] * uvSize, secondOffset = indices[second] * uvSize, du = uvs.array[firstOffset] - uvs.array[secondOffset], dv = uvs.array[firstOffset + 1] - uvs.array[secondOffset + 1];
                if (du * du + dv * dv <= uvTolerance * uvTolerance) continue;
                pairs.push([ indices[first], indices[second] ]); seamIndices.add(indices[first]); seamIndices.add(indices[second]);
            }
            if (seamIndices.size > 1) groups.push(Array.from(seamIndices));
        });
        return { groups: groups, pairs: pairs, vertices: count };
    }
    stitchAttribute(attribute, seams) {
        if (!attribute || !attribute.array) throw new Error("SeamStitchGenerator requires an attribute");
        var itemSize = attribute.itemSize || 1, groups = seams.groups || seams, array = attribute.array;
        for (var groupIndex = 0; groupIndex < groups.length; groupIndex++) {
            var group = groups[groupIndex], average = new Float64Array(itemSize);
            for (var member = 0; member < group.length; member++) for (var component = 0; component < itemSize; component++) average[component] += array[group[member] * itemSize + component];
            for (var averageIndex = 0; averageIndex < itemSize; averageIndex++) average[averageIndex] /= group.length;
            for (var output = 0; output < group.length; output++) for (var outputComponent = 0; outputComponent < itemSize; outputComponent++) array[group[output] * itemSize + outputComponent] = average[outputComponent];
        }
        attribute.needsUpdate = true; attribute.version = (attribute.version || 0) + 1;
        return attribute;
    }
}

export { SeamStitchGenerator };
