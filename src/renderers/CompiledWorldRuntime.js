import { WorldExecutionPlan } from "./WorldExecutionPlan.js";
import { ConservativeVisibilitySystem } from "./ConservativeVisibilitySystem.js";
import { ExecutionCostModel } from "./ExecutionCostModel.js";

function runtimeHash(hash, value) {
    if (typeof value === "number") return Math.imul(hash ^ value, 16777619) >>> 0;
    value = String(value === undefined ? "" : value);
    for (var index = 0; index < value.length; index++) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619) >>> 0;
    return hash;
}

class CompiledWorldRuntime {
    constructor(renderer, options) {
        options = options || {};
        if (!renderer) throw new Error("Compiled world runtime requires renderer");
        this.renderer = renderer;
        this.plan = options.plan || new WorldExecutionPlan(options.executionPlan);
        this.visibility = options.visibility || new ConservativeVisibilitySystem(options.visibilityOptions);
        this.evidence = options.evidence || null;
        this.pipeline = options.pipeline || renderer.gpuDrivenWorld || renderer.gpuDrivenPipeline || null;
        this.scene = null;
        this.sceneToken = null;
        this.sceneHierarchyVersion = -1;
        this.objects = null;
        this.gpuHandles = new Map;
        this.frame = 0;
        this.originalRender = null;
        this.attached = false;
        this.pending = null;
        this.prepareResult = { visible: 0, rejected: 0, plan: this.plan };
        this.visibilityObject = { id: 0, version: 0, bounds: null, projectedPixels: 0, levels: null };
        this.visibilityContext = { cameraToken: null, planes: null, occlusion: null };
        this.visibilityResult = { visible: true, reason: "visible", confidence: 0, lod: null };
        this.visibilityOcclusion = function(value) { return this.evidence.evidence(value); }.bind(this);
        this.requiresVisibilityEvaluation = true;
        this.costmodel = options.costModel || new ExecutionCostModel(options.costOptions);
        this.costmodel.register("prepare");
        this.costmodel.register("render");
        this.costmodel.register("evidence");
        this.stats = { frames: 0, compiles: 0, reusedFrames: 0, dirtyUploads: 0, visible: 0, rejected: 0, smallSceneFrames: 0 };
        if (options.attach !== false) this.attach();
    }
    flatten(scene) {
        if (!scene) return [];
        var hierarchyVersion = Number(scene._hierarchyVersion || scene.version || 0);
        if (this.scene === scene && this.objects && this.sceneHierarchyVersion === hierarchyVersion) return this.objects;
        var objects = [];
        if (Array.isArray(scene.objects)) objects = scene.objects;
        else if (typeof scene.traverse === "function") scene.traverse(function(object) { if (object !== scene && (object.geometry || object.renderable || object.isMesh)) objects.push(object); });
        else if (Array.isArray(scene.children)) {
            var visit = function(object) { objects.push(object); var children = object.children || []; for (var index = 0; index < children.length; index++) visit(children[index]); };
            for (var index = 0; index < scene.children.length; index++) visit(scene.children[index]);
        }
        this.sceneHierarchyVersion = hierarchyVersion;
        this.objects = objects;
        return objects;
    }
    token(scene, objects) {
        var hash = runtimeHash(2166136261, Number(scene && (scene._hierarchyVersion || scene.version || 0)));
        return runtimeHash(hash, objects.length);
    }
    cameraToken(camera) {
        if (!camera) return 0;
        var hash = 2166136261, matrix = camera.viewProjectionMatrix || camera.projectionViewMatrix;
        if (matrix && matrix.elements) matrix = matrix.elements;
        if (!matrix && camera.matrixWorldInverse && camera.projectionMatrix) {
            var view = camera.matrixWorldInverse.elements, projection = camera.projectionMatrix.elements;
            for (var index = 0; index < 16; index++) hash = runtimeHash(hash, Math.fround(view[index] * 1e6));
            for (var projectionIndex = 0; projectionIndex < 16; projectionIndex++) hash = runtimeHash(hash, Math.fround(projection[projectionIndex] * 1e6));
            return hash;
        }
        if (matrix) { for (var matrixIndex = 0; matrixIndex < matrix.length; matrixIndex++) hash = runtimeHash(hash, Math.fround(matrix[matrixIndex] * 1e6)); return hash; }
        hash = runtimeHash(hash, Math.fround(Number(camera.position && camera.position.x || 0) * 1e6));
        hash = runtimeHash(hash, Math.fround(Number(camera.position && camera.position.y || 0) * 1e6));
        hash = runtimeHash(hash, Math.fround(Number(camera.position && camera.position.z || 0) * 1e6));
        return runtimeHash(hash, Number(camera.version || camera._transformVersion || 0));
    }
    projected(record, camera) {
        if (record.source && Number.isFinite(record.source.projectedPixels)) return record.source.projectedPixels;
        var bounds = record.bounds, radius = bounds && Number(bounds.radius || bounds[3] || 0);
        if (!bounds || !camera || !camera.position) return radius;
        var center = bounds.center || bounds, cx = center.x === undefined ? center[0] || 0 : center.x, cy = center.y === undefined ? center[1] || 0 : center.y, cz = center.z === undefined ? center[2] || 0 : center.z;
        var dx = cx - camera.position.x, dy = cy - camera.position.y, dz = cz - camera.position.z, distance = Math.max(1e-6, Math.hypot(dx, dy, dz));
        return radius / distance * Number(this.renderer.domElement && this.renderer.domElement.height || this.renderer.canvas && this.renderer.canvas.height || 1080);
    }
    prepare(scene, camera) {
        var coststart = this.costmodel.begin();
        var result = this.prepareworld(scene, camera);
        this.costmodel.end("prepare", coststart, this.plan.records.length, result.rejected);
        return result;
    }
    prepareworld(scene, camera) {
        this.frame++;
        var hierarchyVersion = Number(scene && (scene._hierarchyVersion || scene.version || 0)), planes = camera && camera.frustumPlanes;
        if (this.scene === scene && this.objects && this.sceneHierarchyVersion === hierarchyVersion && !this.evidence && !this.pipeline && !this.requiresVisibilityEvaluation && (!planes || !planes.length)) {
            var cachedVisible = this.plan.records.length;
            this.stats.reusedFrames++; this.stats.visible += cachedVisible; this.stats.frames++;
            if (cachedVisible <= this.plan.smallSceneThreshold) this.stats.smallSceneFrames++;
            this.prepareResult.visible = cachedVisible; this.prepareResult.rejected = 0;
            return this.prepareResult;
        }
        var objects = this.flatten(scene), token = this.token(scene, objects);
        if (this.scene !== scene || token !== this.sceneToken) {
            var compilestart = this.costmodel.begin();
            this.plan.compile({ objects: objects });
            this.costmodel.end("compile", compilestart, objects.length, 0);
            this.scene = scene;
            this.sceneToken = token;
            this.requiresVisibilityEvaluation = false;
            for (var requirementIndex = 0; requirementIndex < objects.length; requirementIndex++) if (objects[requirementIndex].lodLevels || objects[requirementIndex].levels) { this.requiresVisibilityEvaluation = true; break; }
            this.stats.compiles++;
        } else this.stats.reusedFrames++;
        var simpleVisibility = !this.evidence && (!planes || !planes.length), visible = 0, rejected = 0;
        if (simpleVisibility && !this.pipeline && !this.requiresVisibilityEvaluation) {
            visible = this.plan.records.length;
            this.stats.visible += visible; this.stats.frames++;
            if (visible <= this.plan.smallSceneThreshold) this.stats.smallSceneFrames++;
            this.prepareResult.visible = visible; this.prepareResult.rejected = 0;
            return this.prepareResult;
        }
        if (!simpleVisibility) {
            var cameraToken = this.cameraToken(camera);
            this.visibility.beginFrame(cameraToken);
            if (this.evidence && this.evidence.beginFrame) this.evidence.beginFrame(this.visibility.cameraToken);
        }
        var visibilitystart = this.costmodel.begin();
        for (var index = 0; index < this.plan.records.length; index++) {
            var record = this.plan.records[index], source = record.source, bounds = record.bounds || source && (source.boundingSphere || source.geometry && source.geometry.boundingSphere);
            if (simpleVisibility && !(source.lodLevels || source.levels)) {
                this.plan.setVisibility(record, source.visible !== false, record.lod);
                if (record.visible) visible++; else rejected++;
                continue;
            }
            if (!bounds) { this.plan.setVisibility(record, source.visible !== false, record.lod); visible += record.visible ? 1 : 0; rejected += record.visible ? 0 : 1; continue; }
            var object = this.visibilityObject; object.id = record.id; object.version = source.version || source._transformVersion || source.matrixWorldVersion || 0; object.bounds = bounds; object.projectedPixels = this.projected(record, camera); object.levels = source.lodLevels || source.levels;
            var visibilityContext = this.visibilityContext; visibilityContext.cameraToken = this.visibility.cameraToken; visibilityContext.planes = planes; visibilityContext.occlusion = this.evidence ? this.visibilityOcclusion : null;
            var result = this.visibility.testInto(object, visibilityContext, this.visibilityResult, record.lod || (record.lod = {}));
            this.plan.setVisibility(record, result.visible && source.visible !== false, result.lod);
            source.compiledVisibility = record.visible;
            source.compiledLOD = result.lod;
            if (record.visible) visible++; else rejected++;
        }
        this.costmodel.end("visibility", visibilitystart, this.plan.records.length, rejected);
        if (this.pipeline && this.pipeline.scene) {
            var uploadstart = this.costmodel.begin();
            var gpuScene = this.pipeline.scene, activeHandles = new Set;
            for (var updateIndex = 0; updateIndex < this.plan.records.length; updateIndex++) {
                var update = this.plan.records[updateIndex], updateSource = update.source, handle = this.gpuHandles.get(update.id);
                if (!handle || !gpuScene.valid(handle)) { handle = gpuScene.create({ transform: update.transform && (update.transform.elements || update.transform), bounds: update.bounds, geometry: updateSource.geometryId || 0, material: updateSource.materialId || 0, importance: update.importance }); this.gpuHandles.set(update.id, handle); }
                else { if (update.transform) gpuScene.setTransform(handle, update.transform.elements || update.transform); if (update.bounds) gpuScene.setBounds(handle, update.bounds); gpuScene.setImportance(handle, update.importance); }
                gpuScene.setFlags(handle, update.visible ? Number(updateSource.flags || 1) : 0, Number(updateSource.cell || 0), update.lod ? update.lod.lod : 0); activeHandles.add(update.id); this.stats.dirtyUploads++;
            }
            this.gpuHandles.forEach(function(handle, id, handles) { if (!activeHandles.has(id)) { gpuScene.remove(handle); handles.delete(id); } });
            if (gpuScene.upload) gpuScene.upload();
            this.costmodel.end("upload", uploadstart, this.plan.records.length, 0);
        }
        if (this.evidence && this.evidence.update && this.evidence.constructor.name === "WebGLQueryEvidenceProvider") this.evidence.update();
        this.stats.visible += visible; this.stats.rejected += rejected; this.stats.frames++;
        if (this.plan.records.length <= this.plan.smallSceneThreshold) this.stats.smallSceneFrames++;
        this.prepareResult.visible = visible; this.prepareResult.rejected = rejected;
        return this.prepareResult;
    }
    captureEvidence() {
        var pipeline = this.renderer.gpudriven || this.pipeline;
        if (!this.evidence || !this.evidence.update || !pipeline || typeof pipeline.readVisibility !== "function" || this.pending) return;
        var runtime = this, records = this.plan.records.map(function(record) { return { id: record.id, version: record.source.version || record.source._transformVersion || record.source.matrixWorldVersion || 0 }; });
        this.pending = pipeline.readVisibility().then(function(values) { runtime.evidence.update(records.slice(0, values.length), values, runtime.evidence.frame); }).catch(function() {}).finally(function() { runtime.pending = null; });
    }
    attach() {
        if (this.attached) return this;
        var runtime = this, renderer = this.renderer;
        this.originalRender = renderer.render.bind(renderer);
        renderer.render = function(scene, camera) {
            runtime.costmodel.beginFrame(runtime.frame + 1);
            var prepared = runtime.prepare(scene, camera);
            var renderstart = runtime.costmodel.begin();
            var result = runtime.originalRender(scene, camera);
            runtime.costmodel.end("render", renderstart, prepared.visible, prepared.rejected);
            var evidencestart = runtime.costmodel.begin();
            runtime.captureEvidence();
            runtime.costmodel.end("evidence", evidencestart, prepared.visible, prepared.rejected);
            runtime.costmodel.endFrame(prepared.visible + prepared.rejected, prepared.rejected);
            return result;
        };
        renderer.compiledWorldRuntime = this;
        this.attached = true;
        return this;
    }
    detach() { if (!this.attached) return this; this.renderer.render = this.originalRender; if (this.renderer.compiledWorldRuntime === this) this.renderer.compiledWorldRuntime = null; this.attached = false; return this; }
    invalidate(object) { if (object) { var id = object.id === undefined ? object.uuid : object.id; this.visibility.invalidate(id); this.plan.update(id, { version: Number(object.version || object._transformVersion || 0) + 1 }); this.sceneToken = null; } else { this.sceneToken = null; this.objects = null; this.visibility.invalidate(); } return this; }
    report() { return { attached: this.attached, frame: this.frame, plan: this.plan.report(), visibility: this.visibility.report(), evidence: this.evidence && this.evidence.report ? this.evidence.report() : null, costs: this.costmodel.report(), stats: Object.assign({}, this.stats) }; }
}

function installCompiledWorldRuntime(renderer, options) { return new CompiledWorldRuntime(renderer, options); }

export { CompiledWorldRuntime, installCompiledWorldRuntime };
