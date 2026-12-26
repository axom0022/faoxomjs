const KERNEL_HOOKS = Object.freeze([ "boot", "frame", "suspend", "dispose" ]);

class FaoxomMicroKernel {
    constructor(options) { options = options || {}; this.context = options.context || {}; this.plugins = new Map; this.order = []; this.state = "idle"; this.frame = 0; }
    use(plugin) {
        if (!plugin || !plugin.name) throw new TypeError("Kernel plugin requires a name");
        if (this.plugins.has(plugin.name)) throw new Error("Kernel plugin already registered " + plugin.name);
        for (var key in plugin) if (typeof plugin[key] === "function" && key !== "setup" && KERNEL_HOOKS.indexOf(key) === -1) throw new Error("Kernel plugins may only implement boot, frame, suspend, and dispose hooks");
        var dependencies = (plugin.dependencies || []).slice();
        for (var index = 0; index < dependencies.length; index++) if (!this.plugins.has(dependencies[index])) throw new Error("Kernel plugin dependency is unavailable " + dependencies[index]);
        this.plugins.set(plugin.name, plugin); this.order.push(plugin.name);
        if (plugin.setup) plugin.setup(this.context, this); return this;
    }
    async invoke(hook, value) {
        if (KERNEL_HOOKS.indexOf(hook) === -1) throw new Error("Unknown kernel hook " + hook);
        var names = hook === "dispose" ? this.order.slice().reverse() : this.order;
        for (var index = 0; index < names.length; index++) { var plugin = this.plugins.get(names[index]); if (plugin && plugin[hook]) await plugin[hook](this.context, value, this); }
        return this;
    }
    async boot(value) { if (this.state !== "idle" && this.state !== "suspended") return this; await this.invoke("boot", value); this.state = "running"; return this; }
    async tick(value) { if (this.state !== "running") return this; this.frame++; await this.invoke("frame", value); return this; }
    async suspend(value) { if (this.state !== "running") return this; await this.invoke("suspend", value); this.state = "suspended"; return this; }
    async dispose(value) { if (this.state === "disposed") return this; await this.invoke("dispose", value); this.plugins.clear(); this.order.length = 0; this.state = "disposed"; return this; }
    report() { return { state: this.state, frame: this.frame, hooks: KERNEL_HOOKS.slice(), plugins: this.order.slice() }; }
}

function defineKernelPlugin(plugin) { return Object.freeze(Object.assign({}, plugin)); }

export { FaoxomMicroKernel, KERNEL_HOOKS, defineKernelPlugin };
