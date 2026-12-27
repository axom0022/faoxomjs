import { Object3D } from "../core/Object3D.js";
import { Geometry } from "../geometries/Geometry.js";
import { StandardMaterial } from "../materials/StandardMaterial.js";
import { Mesh } from "../objects/Mesh.js";
import { Scene } from "../scenes/Scene.js";

function toolingClone(value){if(value===undefined)return undefined;var seen=new WeakSet;return JSON.parse(JSON.stringify(value,function(key,item){if(typeof item==="function")return undefined;if(key==="parent"||key==="guiOwner")return undefined;if(item&&typeof item==="object"){if(item.isObject3D)return item.id===undefined?undefined:{objectId:item.id};if(seen.has(item))return undefined;seen.add(item);}return item;}));}
function toolingPath(object,path,value,set){var parts=Array.isArray(path)?path:String(path).split("."),target=object;for(var index=0;index<parts.length-1;index++){if(target[parts[index]]===undefined)target[parts[index]]={};target=target[parts[index]];}var key=parts[parts.length-1],previous=target[key];if(set)target[key]=value;return previous;}

class ToolCommandRegistry {
    constructor(){this.commands=new Map;this.shortcuts=new Map;this.stats={registered:0,executed:0,failed:0};}
    register(id,definition){if(typeof id!=="string"||!id)throw new TypeError("Tool command requires an id");if(!definition||typeof definition.execute!=="function")throw new TypeError("Tool command requires execute(context, input)");if(this.commands.has(id))throw new Error("Tool command already exists: "+id);var command=Object.assign({id:id,label:id,enabled:function(){return true;}},definition);this.commands.set(id,command);if(command.shortcut)this.shortcuts.set(String(command.shortcut).toLowerCase(),id);this.stats.registered++;return this;}
    unregister(id){var command=this.commands.get(id);if(!command)return false;this.commands.delete(id);if(command.shortcut)this.shortcuts.delete(String(command.shortcut).toLowerCase());return true;}
    execute(id,context,input){var command=this.commands.get(id);if(!command)throw new Error("Unknown tool command: "+id);if(command.enabled&&!command.enabled(context,input))return undefined;try{var result=command.execute(context,input);this.stats.executed++;return result;}catch(error){this.stats.failed++;throw error;}}
    executeShortcut(shortcut,context,input){var id=this.shortcuts.get(String(shortcut).toLowerCase());return id?this.execute(id,context,input):undefined;}
    describe(context){return Array.from(this.commands.values(),command=>({id:command.id,label:command.label,category:command.category||"general",shortcut:command.shortcut||null,enabled:command.enabled?!!command.enabled(context):true})).sort((a,b)=>a.category.localeCompare(b.category)||a.label.localeCompare(b.label));}
}

class UndoHistory {
    constructor(options){options=options||{};this.maximum=Math.max(1,Number(options.maximum||256)|0);this.undoStack=[];this.redoStack=[];this.transaction=null;this.stats={executed:0,undo:0,redo:0,discarded:0};}
    execute(action){if(!action||typeof action.redo!=="function"||typeof action.undo!=="function")throw new TypeError("Undo action requires redo and undo functions");action.redo();if(this.transaction)this.transaction.actions.push(action);else this.push(action);this.stats.executed++;return action.result;}
    push(action){this.undoStack.push(action);this.redoStack.length=0;while(this.undoStack.length>this.maximum){this.undoStack.shift();this.stats.discarded++;}return this;}
    begin(label){if(this.transaction)throw new Error("Nested undo transactions are not supported");this.transaction={label:label||"Transaction",actions:[]};return this;}
    commit(){var transaction=this.transaction;if(!transaction)return false;this.transaction=null;if(!transaction.actions.length)return false;this.push({label:transaction.label,redo:function(){for(var action of transaction.actions)action.redo();},undo:function(){for(var index=transaction.actions.length-1;index>=0;index--)transaction.actions[index].undo();}});return true;}
    rollback(){var transaction=this.transaction;if(!transaction)return false;this.transaction=null;for(var index=transaction.actions.length-1;index>=0;index--)transaction.actions[index].undo();return true;}
    undo(){var action=this.undoStack.pop();if(!action)return false;action.undo();this.redoStack.push(action);this.stats.undo++;return true;}
    redo(){var action=this.redoStack.pop();if(!action)return false;action.redo();this.undoStack.push(action);this.stats.redo++;return true;}
    clear(){this.undoStack.length=this.redoStack.length=0;this.transaction=null;return this;}
    report(){return{undo:this.undoStack.length,redo:this.redoStack.length,transaction:!!this.transaction,stats:Object.assign({},this.stats)};}
}

class SceneSelection {
    constructor(){this.items=[];this.active=null;this.listeners=new Set;}
    set(items,active){this.items=Array.from(new Set((Array.isArray(items)?items:[items]).filter(Boolean)));this.active=active&&this.items.includes(active)?active:this.items[this.items.length-1]||null;return this.emit();}
    add(item){if(item&&!this.items.includes(item))this.items.push(item);this.active=item||this.active;return this.emit();}
    remove(item){this.items=this.items.filter(value=>value!==item);if(this.active===item)this.active=this.items[this.items.length-1]||null;return this.emit();}
    clear(){this.items.length=0;this.active=null;return this.emit();}
    onChange(listener){this.listeners.add(listener);return()=>this.listeners.delete(listener);}
    emit(){for(var listener of this.listeners)listener(this);return this;}
    snapshot(){return{ids:this.items.map(item=>item.id),active:this.active&&this.active.id};}
}

class PropertyInspector {
    constructor(history){this.history=history||new UndoHistory;}
    describe(object){if(!object)return[];var properties=[];for(var key of ["name","visible","position.x","position.y","position.z","rotation.x","rotation.y","rotation.z","scale.x","scale.y","scale.z"]){var value=toolingPath(object,key);if(value!==undefined)properties.push({path:key,type:typeof value,value:value});}if(object.material)for(var key of ["opacity","roughness","metalness","wireframe"]){var value=object.material[key];if(value!==undefined)properties.push({path:"material."+key,type:typeof value,value:value});}return properties;}
    set(object,path,value){var previous=toolingClone(toolingPath(object,path));this.history.execute({label:"Set "+path,redo:function(){toolingPath(object,path,toolingClone(value),true);if(object.updateMatrix)object.updateMatrix();},undo:function(){toolingPath(object,path,toolingClone(previous),true);if(object.updateMatrix)object.updateMatrix();}});return this;}
}

class SceneDocumentSerializer {
    constructor(){this.factories=new Map([["Scene",()=>new Scene],["Mesh",()=>new Mesh],["Object3D",()=>new Object3D],["Node",()=>new Object3D]]);}
    register(type,factory){this.factories.set(type,factory);return this;}
    serialize(root){var encode=object=>{var data={type:object.type||"Object3D",name:object.name||"",visible:object.visible!==false,position:object.position&&object.position.toArray([]),quaternion:object.quaternion&&object.quaternion.toArray([]),scale:object.scale&&object.scale.toArray([]),userData:toolingClone(object.userData||{}),children:(object.children||[]).map(encode)};if(object.geometry){data.geometry={attributes:{},index:object.geometry.index&&Array.from(object.geometry.index),groups:toolingClone(object.geometry.groups||[])};for(var name of Object.keys(object.geometry.attributes||{})){var attribute=object.geometry.attributes[name];data.geometry.attributes[name]={array:Array.from(attribute.array),itemSize:attribute.itemSize,normalized:attribute.normalized,constructor:attribute.array.constructor.name};}}if(object.material)data.material={type:object.material.type,color:object.material.color&&object.material.color.getHex?object.material.color.getHex():undefined,opacity:object.material.opacity,transparent:object.material.transparent,roughness:object.material.roughness,metalness:object.material.metalness,wireframe:object.material.wireframe};return data;};return{format:"faoxom-scene-document-1",root:encode(root)};}
    deserialize(document){if(!document||document.format!=="faoxom-scene-document-1")throw new Error("Unsupported Faoxom scene document");var decode=data=>{var factory=this.factories.get(data.type)||this.factories.get("Object3D"),object=factory();object.type=data.type;object.name=data.name;object.visible=data.visible!==false;if(data.position)object.position.fromArray(data.position);if(data.quaternion)object.quaternion.fromArray(data.quaternion);if(data.scale)object.scale.fromArray(data.scale);object.userData=toolingClone(data.userData||{});if(data.geometry){var geometry=new Geometry;for(var name of Object.keys(data.geometry.attributes||{})){var source=data.geometry.attributes[name],Constructor=globalThis[source.constructor]||Float32Array;geometry.setAttribute(name,new Constructor(source.array),source.itemSize,source.normalized);}if(data.geometry.index)geometry.setIndex(data.geometry.index);geometry.groups=toolingClone(data.geometry.groups||[]);object.geometry=geometry;}if(data.material)object.material=new StandardMaterial(data.material);for(var child of data.children||[])object.add(decode(child));object.updateMatrix();return object;};return decode(document.root);}
}

class EngineToolbox {
    constructor(options){options=options||{};this.history=new UndoHistory(options.history);this.selection=new SceneSelection;this.commands=new ToolCommandRegistry;this.inspector=new PropertyInspector(this.history);this.serializer=new SceneDocumentSerializer;this.context={toolbox:this,scene:options.scene||null,renderer:options.renderer||null};this.installDefaults();}
    installDefaults(){this.commands.register("edit.undo",{label:"Undo",category:"edit",shortcut:"ctrl+z",enabled:()=>this.history.undoStack.length>0,execute:()=>this.history.undo()}).register("edit.redo",{label:"Redo",category:"edit",shortcut:"ctrl+shift+z",enabled:()=>this.history.redoStack.length>0,execute:()=>this.history.redo()}).register("selection.clear",{label:"Clear selection",category:"selection",shortcut:"escape",execute:()=>this.selection.clear()}).register("object.delete",{label:"Delete",category:"object",shortcut:"delete",enabled:()=>this.selection.items.length>0,execute:()=>{var records=this.selection.items.map(object=>({object:object,parent:object.parent,index:object.parent?object.parent.children.indexOf(object):-1}));this.history.execute({label:"Delete objects",redo:()=>{for(var record of records)if(record.parent)record.parent.remove(record.object);this.selection.clear();},undo:()=>{for(var record of records)if(record.parent){record.parent.add(record.object);if(record.index>=0){var children=record.parent.children,current=children.indexOf(record.object);children.splice(current,1);children.splice(record.index,0,record.object);}}this.selection.set(records.map(record=>record.object));}});}});return this;}
    execute(id,input){return this.commands.execute(id,this.context,input);}
    setScene(scene){this.context.scene=scene;return this;}
    setRenderer(renderer){this.context.renderer=renderer;return this;}
    save(){if(!this.context.scene)throw new Error("Toolbox has no scene");return this.serializer.serialize(this.context.scene);}
    load(document){var scene=this.serializer.deserialize(document);this.context.scene=scene;this.selection.clear();this.history.clear();return scene;}
    report(){return{commands:this.commands.commands.size,selection:this.selection.snapshot(),history:this.history.report(),scene:!!this.context.scene,renderer:!!this.context.renderer};}
}

export { EngineToolbox, PropertyInspector, SceneDocumentSerializer, SceneSelection, ToolCommandRegistry, UndoHistory };
