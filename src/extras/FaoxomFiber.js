import React from "react";
import { FaoxomJs } from "../core/facade.js";
import { PerspectiveCamera } from "../camera/index.js";
import { BoxGeometry } from "../geometries/index.js";
import { AmbientLight, DirectionalLight, PointLight } from "../lights/index.js";
import { StandardMaterial } from "../materials/index.js";
import { Group, Mesh } from "../objects/index.js";

var fiberenginecontext = React.createContext(null);
var fiberparentcontext = React.createContext(null);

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
function useThree() { var zauqa = React.useContext(fiberenginecontext); if (!zauqa) throw new Error("useThree must be used inside FaoxomCanvas"); return { engine: zauqa, renderer: zauqa.renderer, scene: zauqa.activeScene, camera: zauqa.activeScene && (zauqa.activeScene.activeCamera || zauqa.activeScene.camera), size: { width: zauqa.renderer.width, height: zauqa.renderer.height } }; }
function useFrame(zauqa) { var zauqb = React.useContext(fiberenginecontext), zauqc = React.useRef(zauqa); zauqc.current = zauqa; React.useLayoutEffect(function() { if (!zauqb) return; var zauqa = function(zauqa, zauqd) { zauqc.current({ engine: zauqd, renderer: zauqd.renderer, scene: zauqd.activeScene, camera: zauqd.activeScene && (zauqd.activeScene.activeCamera || zauqd.activeScene.camera), clock: zauqd.time }, zauqa); }; zauqb.onFrame(zauqa); return function() { zauqb.offFrame(zauqa); }; }, [ zauqb ]); }
function useFaoxom() { var zauqa = React.useContext(fiberenginecontext); if (!zauqa) throw new Error("useFaoxom must be used inside FaoxomCanvas"); return zauqa; }

export { FaoxomCanvas, FaoxomCanvas as Canvas, FiberAmbientLight as AmbientLight, FiberDirectionalLight as DirectionalLight, FiberGroup as Group, FiberMesh as Mesh, FiberPerspectiveCamera as PerspectiveCamera, FiberPointLight as PointLight, fiberenginecontext as FaoxomFiberContext, useFaoxom, useFrame, useThree };
