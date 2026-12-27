import { Object3D } from "../core/Object3D.js";
import { BoxGeometry } from "../geometries/BoxGeometry.js";
import { StandardMaterial } from "../materials/StandardMaterial.js";
import { Vector3 } from "../math/Vector3.js";
import { Mesh } from "../objects/Mesh.js";

class GUI3DTheme {
    constructor(values){Object.assign(this,{background:0x20242c,backgroundHover:0x303846,backgroundPressed:0x1368ce,foreground:0xffffff,accent:0x2f8cff,disabled:0x555b66,cornerRadius:.04,depth:.025,padding:.04,gap:.03},values);}
    clone(){return new GUI3DTheme(this);}
}

class GUI3DControl extends Object3D {
    constructor(options){super();options=options||{};this.type="GUI3DControl";this.width=Number(options.width??.4);this.height=Number(options.height??.12);this.depth=Number(options.depth??.025);this.enabled=options.enabled!==false;this.focusable=options.focusable!==false;this.hovered=false;this.pressed=false;this.focused=false;this.value=options.value;this.text=String(options.text??"");this.role=options.role||"control";this.ariaLabel=options.ariaLabel||this.text;this.tabIndex=Number(options.tabIndex??0);this.theme=options.theme||new GUI3DTheme;this.visual=null;this.userData.gui3d=true;this.userData.accessibility={role:this.role,label:this.ariaLabel,tabIndex:this.tabIndex};}
    setEnabled(value){this.enabled=!!value;this.visible=this.enabled||this.visible;this.refresh();return this;}
    setText(value){this.text=String(value);this.ariaLabel=this.ariaLabel||this.text;this.userData.guiText=this.text;this.dispatchEvent({type:"textchange",text:this.text});return this;}
    setValue(value,emit){this.value=value;if(emit!==false)this.dispatchEvent({type:"change",value:value});this.refresh();return this;}
    setTheme(theme){this.theme=theme;this.refresh();return this;}
    setSize(width,height,depth){this.width=Number(width);this.height=Number(height);if(depth!==undefined)this.depth=Number(depth);if(this.visual){this.remove(this.visual);this.visual=null;}this.buildVisual();return this;}
    buildVisual(){if(this.visual)return this.visual;var material=new StandardMaterial({color:this.theme.background,roughness:.72,metalness:.02});this.visual=new Mesh(new BoxGeometry(this.width,this.height,this.depth),material);this.visual.userData.guiOwner=this;this.add(this.visual);this.userData.guiText=this.text;return this.visual;}
    refresh(){if(!this.visual)return this;var color=!this.enabled?this.theme.disabled:this.pressed?this.theme.backgroundPressed:this.hovered?this.theme.backgroundHover:this.theme.background;if(this.visual.material&&this.visual.material.color&&this.visual.material.color.set)this.visual.material.color.set(color);this.visual.scale.set(this.pressed ? .97 : 1,this.pressed ? .97 : 1,1);return this;}
    containsLocalPoint(point){return Math.abs(point.x)<=this.width*.5&&Math.abs(point.y)<=this.height*.5&&Math.abs(point.z)<=Math.max(this.depth*.5,.025);}
    pointer(type,event){if(!this.enabled)return false;if(type==="enter")this.hovered=true;else if(type==="leave"){this.hovered=false;this.pressed=false;}else if(type==="down")this.pressed=true;else if(type==="up"){var activate=this.pressed;this.pressed=false;if(activate)this.activate(event);}this.refresh();this.dispatchEvent(Object.assign({type:"pointer"+type,control:this},event));return true;}
    activate(event){this.dispatchEvent({type:"activate",control:this,source:event&&event.source});return this;}
}

class GUI3DText extends GUI3DControl {
    constructor(text,options){options=Object.assign({text:text,role:"text",focusable:false,depth:.005},options);super(options);this.type="GUI3DText";this.align=options.align||"center";this.fontSize=Number(options.fontSize??.05);this.color=options.color??this.theme.foreground;this.userData.guiTextStyle={align:this.align,fontSize:this.fontSize,color:this.color};}
}
class GUI3DButton extends GUI3DControl { constructor(text,options){super(Object.assign({text:text,role:"button"},options));this.type="GUI3DButton";this.buildVisual();} }
class GUI3DToggle extends GUI3DButton {
    constructor(text,options){super(text,Object.assign({role:"switch"},options));this.type="GUI3DToggle";this.checked=!!(options&&options.checked);this.userData.accessibility.checked=this.checked;this.refresh();}
    activate(event){this.checked=!this.checked;this.value=this.checked;this.userData.accessibility.checked=this.checked;this.dispatchEvent({type:"change",value:this.checked,control:this,source:event&&event.source});return super.activate(event);}
    refresh(){super.refresh();if(this.visual&&this.checked&&this.visual.material.color.set)this.visual.material.color.set(this.theme.accent);return this;}
}
class GUI3DSlider extends GUI3DControl {
    constructor(options){options=Object.assign({role:"slider",value:0,minimum:0,maximum:1,step:.01},options);super(options);this.type="GUI3DSlider";this.minimum=Number(options.minimum);this.maximum=Number(options.maximum);this.step=Math.max(Number.EPSILON,Number(options.step));this.value=this.clamp(Number(options.value));this.buildVisual();this.thumb=new Mesh(new BoxGeometry(this.height*.7,this.height*.85,this.depth*1.5),new StandardMaterial({color:this.theme.accent,roughness:.55}));this.add(this.thumb);this.refresh();}
    clamp(value){value=Math.max(this.minimum,Math.min(this.maximum,value));return Math.round((value-this.minimum)/this.step)*this.step+this.minimum;}
    setValue(value,emit){this.value=this.clamp(Number(value));if(emit!==false)this.dispatchEvent({type:"change",value:this.value,control:this});return this.refresh();}
    setFromLocalX(x){return this.setValue(this.minimum+(Math.max(-.5,Math.min(.5,x/this.width))+.5)*(this.maximum-this.minimum));}
    refresh(){super.refresh();if(this.thumb){var t=(this.value-this.minimum)/Math.max(Number.EPSILON,this.maximum-this.minimum);this.thumb.position.x=(t-.5)*(this.width-this.height*.7);this.thumb.updateMatrix();}return this;}
}
class GUI3DTextInput extends GUI3DControl {
    constructor(options){options=Object.assign({role:"textbox",text:"",value:""},options);super(options);this.type="GUI3DTextInput";this.value=String(options.value??options.text??"");this.placeholder=String(options.placeholder??"");this.maximumLength=Math.max(0,Number(options.maximumLength??4096)|0);this.selectionStart=this.selectionEnd=this.value.length;this.buildVisual();this.syncText();}
    syncText(){this.text=this.value||this.placeholder;this.userData.guiText=this.text;this.userData.placeholder=!this.value;return this;}
    insert(text){text=String(text);this.value=(this.value.slice(0,this.selectionStart)+text+this.value.slice(this.selectionEnd)).slice(0,this.maximumLength);this.selectionStart=this.selectionEnd=Math.min(this.selectionStart+text.length,this.value.length);this.syncText();this.dispatchEvent({type:"input",value:this.value});return this;}
    backspace(){if(this.selectionStart!==this.selectionEnd)return this.insert("");if(this.selectionStart>0){this.selectionStart--;return this.insert("");}return this;}
    key(key){if(key==="Backspace")return this.backspace();if(key==="Enter"){this.dispatchEvent({type:"submit",value:this.value});return this;}if(key.length===1)return this.insert(key);return this;}
}

class GUI3DPanel extends GUI3DControl {
    constructor(options){options=Object.assign({role:"group",focusable:false,width:1,height:1,layout:"vertical"},options);super(options);this.type="GUI3DPanel";this.layout=options.layout;this.columns=Math.max(1,Number(options.columns||1)|0);this.gap=Number(options.gap??this.theme.gap);this.padding=Number(options.padding??this.theme.padding);this.controls=[];if(options.background)this.buildVisual();}
    addControl(control){if(!(control instanceof GUI3DControl))throw new TypeError("GUI3DPanel accepts GUI3DControl instances");this.controls.push(control);this.add(control);this.arrange();return control;}
    removeControl(control){var index=this.controls.indexOf(control);if(index>=0)this.controls.splice(index,1);this.remove(control);this.arrange();return this;}
    arrange(){var availableWidth=this.width-this.padding*2,availableHeight=this.height-this.padding*2;if(this.layout==="horizontal"){var x=-availableWidth*.5;for(var control of this.controls){x+=control.width*.5;control.position.set(x,0,this.depth*.5+control.depth*.5);x+=control.width*.5+this.gap;}}else if(this.layout==="grid"){var rows=Math.ceil(this.controls.length/this.columns),cellWidth=(availableWidth-this.gap*(this.columns-1))/this.columns,cellHeight=(availableHeight-this.gap*Math.max(0,rows-1))/Math.max(1,rows);this.controls.forEach((control,index)=>{var column=index%this.columns,row=Math.floor(index/this.columns);control.position.set(-availableWidth*.5+cellWidth*(column+.5),availableHeight*.5-cellHeight*(row+.5),this.depth*.5+control.depth*.5);});}else{var y=availableHeight*.5;for(var control of this.controls){y-=control.height*.5;control.position.set(0,y,this.depth*.5+control.depth*.5);y-=control.height*.5+this.gap;}}this.matrixWorldNeedsUpdate=true;return this;}
}

class GUI3DVirtualKeyboard extends GUI3DPanel {
    constructor(options){options=Object.assign({layout:"grid",columns:10,width:1.35,height:.5},options);super(options);this.type="GUI3DVirtualKeyboard";this.target=null;var keys=options.keys||[..."1234567890QWERTYUIOPASDFGHJKLZXCVBNM", "Backspace", "Enter"];for(let key of keys){var button=new GUI3DButton(key,{width:key.length>1?.2:.1,height:.09});button.addEventListener("activate",()=>{if(this.target)this.target.key(key);});this.addControl(button);}}
    attach(input){if(!(input instanceof GUI3DTextInput))throw new TypeError("Virtual keyboard target must be GUI3DTextInput");this.target=input;return this;}
}

class GUI3DManager {
    constructor(scene,options){this.scene=scene||null;this.options=options||{};this.root=new Object3D;this.root.name="GUI3D";this.controls=[];this.hovered=null;this.focused=null;this.capturing=null;this.stats={controls:0,pointerEvents:0,focusChanges:0,activations:0};if(scene&&scene.add)scene.add(this.root);}
    add(control){if(!(control instanceof GUI3DControl))throw new TypeError("GUI3DManager accepts GUI3DControl instances");this.controls.push(control);this.root.add(control);control.traverse(value=>{if(value instanceof GUI3DControl&&!this.controls.includes(value))this.controls.push(value);});this.stats.controls=this.controls.length;return control;}
    remove(control){this.controls=this.controls.filter(value=>value!==control&&value.parent!==control);this.root.remove(control);this.stats.controls=this.controls.length;return this;}
    focus(control){if(control&&!control.focusable)return this;if(this.focused===control)return this;if(this.focused){this.focused.focused=false;this.focused.dispatchEvent({type:"blur"});}this.focused=control||null;if(this.focused){this.focused.focused=true;this.focused.dispatchEvent({type:"focus"});}this.stats.focusChanges++;return this;}
    focusNext(reverse){var values=this.controls.filter(control=>control.visible&&control.enabled&&control.focusable).sort((a,b)=>a.tabIndex-b.tabIndex||a.id-b.id);if(!values.length)return this;var index=values.indexOf(this.focused),step=reverse?-1:1;this.focus(values[(index+step+values.length)%values.length]);return this;}
    hitTest(ray){var best=null,bestDistance=Infinity;for(var control of this.controls){if(!control.visible||!control.enabled||control instanceof GUI3DPanel)continue;control.updateMatrixWorld(true);var origin=control.worldToLocal(ray.origin.clone()),direction=ray.direction.clone().transformDirection(control.matrixWorld.clone().invert()),halfDepth=Math.max(control.depth*.5,.001);if(Math.abs(direction.z)<1e-9)continue;var t=(-origin.z+halfDepth)/direction.z;if(t<0)continue;var point=origin.addScaledVector(direction,t);if(Math.abs(point.x)<=control.width*.5&&Math.abs(point.y)<=control.height*.5&&t<bestDistance){best={control:control,distance:t,point:point};bestDistance=t;}}return best;}
    pointer(type,ray,source){var hit=this.capturing&&type!=="down"?{control:this.capturing}:this.hitTest(ray),control=hit&&hit.control;if(control!==this.hovered){if(this.hovered)this.hovered.pointer("leave",{source:source});this.hovered=control;if(control)control.pointer("enter",{source:source});}if(type==="down"&&control){this.capturing=control;this.focus(control);}if(control)control.pointer(type,{source:source,hit:hit});if(type==="up"){if(control)this.stats.activations++;this.capturing=null;}this.stats.pointerEvents++;return hit;}
    key(key){if(key==="Tab")return this.focusNext(false);if(this.focused&&typeof this.focused.key==="function")this.focused.key(key);return this;}
    accessibilityTree(){return this.controls.filter(control=>control.visible).map(control=>({id:control.id,role:control.role,label:control.ariaLabel,value:control.value,enabled:control.enabled,focused:control.focused,tabIndex:control.tabIndex}));}
    report(){return Object.assign({},this.stats,{hovered:this.hovered&&this.hovered.id,focused:this.focused&&this.focused.id});}
    dispose(){if(this.root.parent)this.root.parent.remove(this.root);this.controls.length=0;this.hovered=this.focused=this.capturing=null;}
}

export { GUI3DButton, GUI3DControl, GUI3DManager, GUI3DPanel, GUI3DSlider, GUI3DText, GUI3DTextInput, GUI3DTheme, GUI3DToggle, GUI3DVirtualKeyboard };
