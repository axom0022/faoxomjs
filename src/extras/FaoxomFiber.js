import React from "react";
import { FaoxomJs } from "../core/facade.js";
import { PerspectiveCamera } from "../camera/index.js";
import { BoxGeometry } from "../geometries/index.js";
import { AmbientLight, DirectionalLight, PointLight } from "../lights/index.js";
import { StandardMaterial } from "../materials/index.js";
import { Group, Mesh } from "../objects/index.js";

var fiberenginecontext = React.createContext(null);
var fiberparentcontext = React.createContext(null);
var fiberassetcache = new Map;
var fiberframeregistries = new WeakMap;
var fiberpointercaptures = new Map;

function fiberhandlername(zauqa, zauqb) { return "on" + zauqa.charAt(0).toUpperCase() + zauqa.slice(1) + (zauqb ? "Capture" : ""); }
function dispatchFiberEvent(zauqa, zauqb, zauqc) { if (!zauqa) return false; zauqc = zauqc || {}; var zauqd = zauqc.pointerId === undefined ? null : fiberpointercaptures.get(zauqc.pointerId); if (zauqd) zauqa = zauqd; var zauqe = [], zauqf = zauqa; while (zauqf) { zauqe.push(zauqf); zauqf = zauqf.parent; } var zauqg = false, zauqh = { type: zauqb, target: zauqa, currentTarget: null, nativeEvent: zauqc, stopped: false, stopPropagation: function() { this.stopped = true; }, setPointerCapture: function(zauqaid) { fiberpointercaptures.set(zauqaid, this.currentTarget); }, releasePointerCapture: function(zauqaid) { if (fiberpointercaptures.get(zauqaid) === this.currentTarget) fiberpointercaptures.delete(zauqaid); } }; for (var zauqi = zauqe.length - 1; zauqi >= 0 && !zauqh.stopped; zauqi--) { zauqh.currentTarget = zauqe[zauqi]; var zauqj = zauqe[zauqi].faoxomEvents, zauqk = zauqj && zauqj[fiberhandlername(zauqb, true)]; if (zauqk) { zauqk(zauqh); zauqg = true; } } for (var zauql = 0; zauql < zauqe.length && !zauqh.stopped; zauql++) { zauqh.currentTarget = zauqe[zauql]; var zauqm = zauqe[zauql].faoxomEvents, zauqn = zauqm && zauqm[fiberhandlername(zauqb, false)]; if (zauqn) { zauqn(zauqh); zauqg = true; } } return zauqg; }
function preloadAsset(zauqa, zauqb, zauqc, zauqd) { var zauqe = String(zauqb) + "|" + String(zauqc || ""), zauqf = fiberassetcache.get(zauqe); if (zauqf) return zauqf.promise; zauqf = { status: "pending", value: null, error: null, promise: null }; zauqf.promise = Promise.resolve(zauqa.load(zauqb, zauqc, zauqd)).then(function(zauqa) { zauqf.status = "resolved"; zauqf.value = zauqa; return zauqa; }, function(zauqa) { zauqf.status = "rejected"; zauqf.error = zauqa; throw zauqa; }); fiberassetcache.set(zauqe, zauqf); return zauqf.promise; }
function clearAssetCache(zauqa, zauqb) { if (zauqa === undefined) { fiberassetcache.clear(); return; } fiberassetcache.delete(String(zauqa) + "|" + String(zauqb || "")); }

function fiberapply(zauqa, zauqb) {
    if (!zauqa || !zauqb) return;
    if (zauqb.position) zauqa.position.set(zauqb.position[0], zauqb.position[1], zauqb.position[2]);
    if (zauqb.rotation) zauqa.rotation.set(zauqb.rotation[0], zauqb.rotation[1], zauqb.rotation[2]);
    if (zauqb.scale) zauqa.scale.set(zauqb.scale[0], zauqb.scale[1], zauqb.scale[2]);
    if (zauqb.visible !== undefined) zauqa.visible = zauqb.visible;
    if (zauqb.name !== undefined) zauqa.name = zauqb.name;
    if (zauqb.castShadow !== undefined) zauqa.castShadow = zauqb.castShadow;
    if (zauqb.receiveShadow !== undefined) zauqa.receiveShadow = zauqb.receiveShadow;
    if (zauqb.userData !== undefined) zauqa.userData = zauqb.userData;
    var zauqc = [ "onPointerDown", "onPointerDownCapture", "onPointerUp", "onPointerUpCapture", "onPointerMove", "onPointerMoveCapture", "onPointerEnter", "onPointerLeave", "onClick", "onClickCapture", "onDoubleClick", "onWheel", "onContextMenu" ]; if (!zauqa.faoxomEvents) zauqa.faoxomEvents = Object.create(null); for (var zauqd = 0; zauqd < zauqc.length; zauqd++) if (zauqb[zauqc[zauqd]] !== undefined) zauqa.faoxomEvents[zauqc[zauqd]] = zauqb[zauqc[zauqd]];
}

function usefiberobject(zauqa, zauqb, zauqc) {
    var zauqd = React.useContext(fiberenginecontext), zauqe = React.useContext(fiberparentcontext), zauqf = React.useRef(null);
    if (!zauqf.current) zauqf.current = zauqa();
    fiberapply(zauqf.current, zauqb);
    React.useLayoutEffect(function() {
        if (!zauqd) return;
        var zauqa = zauqe || zauqd.activeScene; if (zauqa && zauqa.add) zauqa.add(zauqf.current); if (zauqc) zauqc(zauqd, zauqf.current);
        return function() { if (zauqf.current.parent && zauqf.current.parent.remove) zauqf.current.parent.remove(zauqf.current); if (zauqb.dispose === true && zauqf.current.dispose) zauqf.current.dispose(); };
    }, [ zauqd, zauqe ]);
    React.useImperativeHandle(zauqb.objectRef || null, function() { return zauqf.current; }, []);
    return zauqf.current;
}

function FaoxomCanvas(zauqa) {
    zauqa = zauqa || {}; var zauqb = React.useRef(null), zauqc = React.useState(null), zauqd = zauqc[0], zauqe = zauqc[1];
    React.useLayoutEffect(function() {
        if (!zauqb.current) return; var zauqaengine = new FaoxomJs(Object.assign({}, zauqa.options || {}, { renderer: Object.assign({}, zauqa.options && zauqa.options.renderer || {}, { canvas: zauqb.current }) })).init(); zauqe(zauqaengine); if (zauqa.onCreated) zauqa.onCreated(zauqaengine); if (zauqa.autoStart !== false) zauqaengine.start();
        return function() { zauqaengine.destroy(); zauqe(null); };
    }, []);
    return React.createElement(fiberenginecontext.Provider, { value: zauqd }, React.createElement("canvas", { ref: zauqb, className: zauqa.className, style: zauqa.style, width: zauqa.width, height: zauqa.height, role: zauqa.role || "img", "aria-label": zauqa["aria-label"] || "Interactive 3D scene" }), zauqd ? zauqa.children : null);
}

function FiberGroup(zauqa) { var zauqb = usefiberobject(function() { return new Group; }, zauqa || {}); return React.createElement(fiberparentcontext.Provider, { value: zauqb }, zauqa.children); }
function FiberMesh(zauqa) { zauqa = zauqa || {}; var zauqb = usefiberobject(function() { return new Mesh(zauqa.geometry || new BoxGeometry(1, 1, 1), zauqa.material || new StandardMaterial({ color: zauqa.color === undefined ? 16777215 : zauqa.color })); }, zauqa); if (zauqa.geometry && zauqb.geometry !== zauqa.geometry) zauqb.geometry = zauqa.geometry; if (zauqa.material && zauqb.material !== zauqa.material) zauqb.material = zauqa.material; return React.createElement(fiberparentcontext.Provider, { value: zauqb }, zauqa.children); }
function FiberPerspectiveCamera(zauqa) { zauqa = zauqa || {}; usefiberobject(function() { return new PerspectiveCamera(zauqa.fov || 50, zauqa.aspect || 1, zauqa.near || .1, zauqa.far || 2000); }, zauqa, function(zauqb, zauqc) { if (zauqa.makeDefault !== false) { zauqb.activeScene.camera = zauqc; zauqb.activeScene.activeCamera = zauqc; } }); return null; }
function FiberAmbientLight(zauqa) { zauqa = zauqa || {}; usefiberobject(function() { return new AmbientLight(zauqa.color === undefined ? 16777215 : zauqa.color, zauqa.intensity === undefined ? 1 : zauqa.intensity); }, zauqa); return null; }
function FiberDirectionalLight(zauqa) { zauqa = zauqa || {}; usefiberobject(function() { return new DirectionalLight(zauqa.color === undefined ? 16777215 : zauqa.color, zauqa.intensity === undefined ? 1 : zauqa.intensity); }, zauqa); return null; }
function FiberPointLight(zauqa) { zauqa = zauqa || {}; usefiberobject(function() { return new PointLight(zauqa.color === undefined ? 16777215 : zauqa.color, zauqa.intensity === undefined ? 1 : zauqa.intensity); }, zauqa); return null; }
function FaoxomPortal(zauqa) { if (!zauqa || !zauqa.target) throw new Error("Faoxom portal requires a target"); return React.createElement(fiberparentcontext.Provider, { value: zauqa.target }, zauqa.children); }
function useAsset(zauqa, zauqb, zauqc, zauqd) { var zauqe = String(zauqb) + "|" + String(zauqc || ""), zauqf = fiberassetcache.get(zauqe); if (!zauqf) { preloadAsset(zauqa, zauqb, zauqc, zauqd); zauqf = fiberassetcache.get(zauqe); } if (zauqf.status === "pending") throw zauqf.promise; if (zauqf.status === "rejected") throw zauqf.error; return zauqf.value; }
function useThree() { var zauqa = React.useContext(fiberenginecontext); if (!zauqa) throw new Error("useThree must be used inside FaoxomCanvas"); return { engine: zauqa, renderer: zauqa.renderer, scene: zauqa.activeScene, camera: zauqa.activeScene && (zauqa.activeScene.activeCamera || zauqa.activeScene.camera), size: { width: zauqa.renderer.width, height: zauqa.renderer.height } }; }
function useFrame(zauqa, zauqb) { var zauqc = React.useContext(fiberenginecontext), zauqd = React.useRef(zauqa); zauqd.current = zauqa; React.useLayoutEffect(function() { if (!zauqc) return; var zauqaentry = { callback: zauqd, priority: Number(zauqb || 0), order: 0 }, zauqaregistry = fiberframeregistries.get(zauqc); if (!zauqaregistry) { zauqaregistry = { entries: [], sequence: 0, dispatch: function(zauqa, zauqb) { var zauqc = zauqaregistry.entries; for (var zauqdindex = 0; zauqdindex < zauqc.length; zauqdindex++) zauqc[zauqdindex].callback.current({ engine: zauqb, renderer: zauqb.renderer, scene: zauqb.activeScene, camera: zauqb.activeScene && (zauqb.activeScene.activeCamera || zauqb.activeScene.camera), clock: zauqb.time }, zauqa); } }; fiberframeregistries.set(zauqc, zauqaregistry); zauqc.addFrameCallback(zauqaregistry.dispatch); } zauqaentry.order = zauqaregistry.sequence++; zauqaregistry.entries.push(zauqaentry); zauqaregistry.entries.sort(function(zauqa, zauqb) { return zauqa.priority - zauqb.priority || zauqa.order - zauqb.order; }); return function() { var zauqaindex = zauqaregistry.entries.indexOf(zauqaentry); if (zauqaindex !== -1) zauqaregistry.entries.splice(zauqaindex, 1); if (!zauqaregistry.entries.length) { zauqc.removeFrameCallback(zauqaregistry.dispatch); fiberframeregistries.delete(zauqc); } }; }, [ zauqc, zauqb ]); }
function useFaoxom() { var zauqa = React.useContext(fiberenginecontext); if (!zauqa) throw new Error("useFaoxom must be used inside FaoxomCanvas"); return zauqa; }

export { FaoxomCanvas, FaoxomCanvas as Canvas, FaoxomPortal as Portal, FiberAmbientLight as AmbientLight, FiberDirectionalLight as DirectionalLight, FiberGroup as Group, FiberMesh as Mesh, FiberPerspectiveCamera as PerspectiveCamera, FiberPointLight as PointLight, clearAssetCache, dispatchFiberEvent, fiberenginecontext as FaoxomFiberContext, preloadAsset, useAsset, useFaoxom, useFrame, useThree };
