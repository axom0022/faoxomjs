class RendererPluginRegistry {
    constructor() { this.plugins = new Map; this.order = []; }
    register(plugin) {
        if (!plugin || typeof plugin.id !== "string" || !plugin.id) throw new TypeError("Renderer plugin requires a stable id");
        if (this.plugins.has(plugin.id)) throw new Error("Renderer plugin already registered: " + plugin.id);
        var record = { id: plugin.id, priority: Number(plugin.priority || 0), install: plugin.install, beforeFrame: plugin.beforeFrame, afterFrame: plugin.afterFrame, dispose: plugin.dispose, capabilities: Array.from(plugin.capabilities || []) };
        this.plugins.set(record.id, record); this.order.push(record); this.order.sort(function(a,b){return b.priority-a.priority||a.id.localeCompare(b.id);}); return this;
    }
    unregister(id) { var plugin=this.plugins.get(id); if(!plugin)return false; this.plugins.delete(id); this.order=this.order.filter(function(value){return value!==plugin;}); return true; }
    list() { return this.order.map(function(plugin){return {id:plugin.id,priority:plugin.priority,capabilities:plugin.capabilities.slice()};}); }
}

class FaoxomRenderer {
    constructor(options) {
        this.options=Object.assign({backend:"auto",powerPreference:"high-performance",antialias:true,alpha:true},options);this.backend=null;this.backendName=null;this.canvas=this.options.canvas||null;this.plugins=new RendererPluginRegistry;this.passes=[];this.initialized=false;this.frame=0;this.stats={initializations:0,frames:0,pluginCalls:0,backendLoads:0};
    }
    use(plugin){this.plugins.register(plugin);if(this.initialized&&typeof plugin.install==="function")plugin.install(this);return this;}
    addPass(pass){if(!pass||typeof pass.render!=="function")throw new TypeError("Renderer pass requires render(renderer, scene, camera)");this.passes.push(pass);return this;}
    removePass(pass){var index=this.passes.indexOf(pass);if(index>=0)this.passes.splice(index,1);return this;}
    async initialize(canvas,options){if(this.initialized)return this;this.canvas=canvas||this.canvas;this.options=Object.assign({},this.options,options);var requested=this.options.backend,webgpu=typeof navigator!=="undefined"&&navigator.gpu;if(requested==="auto")requested=webgpu?"webgpu":"webgl2";if(requested==="webgpu"&&!webgpu&&this.options.fallback!==false)requested="webgl2";var module,Backend;if(requested==="webgpu"){module=await import("./WebGPURenderer.js");Backend=module.WebGPURenderer;}else if(requested==="webgl2"||requested==="webgl"){module=await import("./WebGLRenderer.js");Backend=module.WebGLRenderer;requested="webgl2";}else throw new Error("Unknown renderer backend "+requested);this.stats.backendLoads++;this.backend=new Backend(Object.assign({},this.options,{canvas:this.canvas}));if(typeof this.backend.init==="function")await this.backend.init();this.backendName=requested;this.initialized=true;this.stats.initializations++;for(var plugin of this.plugins.order)if(typeof plugin.install==="function"){await plugin.install(this);this.stats.pluginCalls++;}return this;}
    async preload(backends){var names=backends||["webgl2","webgpu"],loads=[];if(names.includes("webgl2")||names.includes("webgl"))loads.push(import("./WebGLRenderer.js"));if(names.includes("webgpu"))loads.push(import("./WebGPURenderer.js"));await Promise.all(loads);return this;}
    setSize(width,height,pixelRatio){if(!this.backend)throw new Error("Renderer is not initialized");if(pixelRatio!==undefined&&this.backend.setPixelRatio)this.backend.setPixelRatio(pixelRatio);if(this.backend.setSize)this.backend.setSize(width,height);return this;}
    render(scene,camera){if(!this.backend)throw new Error("Renderer is not initialized");var context={renderer:this,backend:this.backend,scene:scene,camera:camera,frame:this.frame++};for(var plugin of this.plugins.order)if(typeof plugin.beforeFrame==="function"){plugin.beforeFrame(context);this.stats.pluginCalls++;}if(this.passes.length)for(var pass of this.passes)pass.render(this.backend,scene,camera,context);else this.backend.render(scene,camera);for(var index=this.plugins.order.length-1;index>=0;index--){var plugin=this.plugins.order[index];if(typeof plugin.afterFrame==="function"){plugin.afterFrame(context);this.stats.pluginCalls++;}}this.stats.frames++;return this;}
    capability(name){if(this.backend&&this.backend.capabilities&&name in this.backend.capabilities)return this.backend.capabilities[name];return this.plugins.order.some(function(plugin){return plugin.capabilities.includes(name);});}
    report(){return{backend:this.backendName,initialized:this.initialized,plugins:this.plugins.list(),passes:this.passes.length,stats:Object.assign({},this.stats)};}
    dispose(){for(var index=this.plugins.order.length-1;index>=0;index--){var plugin=this.plugins.order[index];if(typeof plugin.dispose==="function")plugin.dispose(this);}if(this.backend&&this.backend.dispose)this.backend.dispose();this.backend=null;this.initialized=false;return this;}
}

function defineRendererPlugin(id,definition){return Object.assign({id:id},definition||{});}

export { FaoxomRenderer, RendererPluginRegistry, defineRendererPlugin };
