class LODRegionGraph {
    constructor(options) {
        options = options || {};
        this.nodes = new Map;
        this.regions = new Map;
        this.transitions = new Map;
        this.transitionFrames = Math.max(1, Math.floor(options.transitionFrames || 12));
    }
    addNode(id, options) {
        if (id === undefined || id === null) throw new Error("LODRegionGraph node id is required");
        options = options || {};
        this.nodes.set(id, { id: id, minimumPixels: Math.max(0, Number(options.minimumPixels) || 0), payload: options.payload, children: Array.isArray(options.children) ? options.children.slice() : [] });
        return this;
    }
    connect(parentId, childId) {
        var parent = this.nodes.get(parentId);
        if (!parent || !this.nodes.has(childId)) throw new Error("LODRegionGraph connection references an unknown node");
        if (parent.children.indexOf(childId) === -1) parent.children.push(childId);
        this.validate();
        return this;
    }
    setRegion(regionId, rootId) { if (!this.nodes.has(rootId)) throw new Error("LODRegionGraph region root is unknown"); this.regions.set(regionId, rootId); this.validate(); return this; }
    validate() {
        var nodes = this.nodes, visiting = new Set, visited = new Set;
        var visit = function(id) {
            if (visiting.has(id)) throw new Error("LODRegionGraph contains a cycle");
            if (visited.has(id)) return;
            var node = nodes.get(id); if (!node) throw new Error("LODRegionGraph references an unknown child");
            visiting.add(id); for (var index = 0; index < node.children.length; index++) visit(node.children[index]); visiting.delete(id); visited.add(id);
        };
        this.regions.forEach(function(root) { visit(root); });
        return true;
    }
    select(regionId, projectedPixels, frame) {
        var rootId = this.regions.get(regionId); if (rootId === undefined) throw new Error("LODRegionGraph region is unknown");
        var pixels = Math.max(0, Number(projectedPixels) || 0), selected = this.nodes.get(rootId), changed = true;
        while (changed) {
            changed = false; var candidate = null;
            for (var index = 0; index < selected.children.length; index++) {
                var child = this.nodes.get(selected.children[index]);
                if (child.minimumPixels <= pixels && (!candidate || child.minimumPixels > candidate.minimumPixels)) candidate = child;
            }
            if (candidate) { selected = candidate; changed = true; }
        }
        frame = Math.max(0, Math.floor(frame || 0));
        var previous = this.transitions.get(regionId);
        if (!previous || previous.current !== selected.id) previous = { previous: previous ? previous.current : selected.id, current: selected.id, started: frame };
        this.transitions.set(regionId, previous);
        var progress = Math.min(1, Math.max(0, (frame - previous.started + 1) / this.transitionFrames));
        return { regionId: regionId, previous: previous.previous, current: previous.current, progress: progress, payload: selected.payload, projectedPixels: pixels };
    }
    serialize() { return { version: 1, transitionFrames: this.transitionFrames, nodes: Array.from(this.nodes.values()).map(function(node) { return { id: node.id, minimumPixels: node.minimumPixels, payload: node.payload, children: node.children.slice() }; }), regions: Array.from(this.regions.entries()) }; }
    restore(state) { if (!state || state.version !== 1) throw new Error("Unsupported LODRegionGraph state"); this.nodes.clear(); this.regions.clear(); this.transitions.clear(); this.transitionFrames = state.transitionFrames; for (var index = 0; index < state.nodes.length; index++) this.addNode(state.nodes[index].id, state.nodes[index]); for (var regionIndex = 0; regionIndex < state.regions.length; regionIndex++) this.setRegion(state.regions[regionIndex][0], state.regions[regionIndex][1]); this.validate(); return this; }
}

export { LODRegionGraph };
