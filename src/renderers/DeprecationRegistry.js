class DeprecationRegistry {
    constructor(options) {
        options = options || {};
        this.version = options.version || "current";
        this.maximumEvents = Math.max(1, Math.floor(options.maximumEvents || 256));
        this.oncePerCallsite = options.oncePerCallsite !== false;
        this.captureStack = options.captureStack === true;
        this.callsites = new Set;
        this.entries = new Map;
        this.events = [];
        this.listeners = new Set;
    }
    register(name, options) {
        options = options || {};
        if (!name) throw new Error("DeprecationRegistry requires a name");
        this.entries.set(name, { name: name, replacement: options.replacement || null, since: options.since || this.version, removeIn: options.removeIn || null, message: options.message || null, count: 0, firstSeen: null, lastSeen: null });
        return this;
    }
    use(name, data) {
        var entry = this.entries.get(name);
        if (!entry) throw new Error("Unknown deprecated API " + name);
        var at = Date.now(), stack = this.captureStack || this.oncePerCallsite ? new Error().stack || "" : "", lines = stack.split("\n"), callsite = lines.length > 2 ? lines[2].trim() : "unknown", callsiteKey = name + "|" + callsite; entry.count++; entry.firstSeen = entry.firstSeen === null ? at : entry.firstSeen; entry.lastSeen = at;
        var event = { code: "deprecatedApi", name: name, replacement: entry.replacement, since: entry.since, removeIn: entry.removeIn, message: entry.message, at: at, callsite: callsite, stack: this.captureStack ? stack : null, data: data || null };
        if (this.oncePerCallsite && this.callsites.has(callsiteKey)) return event; this.callsites.add(callsiteKey);
        this.events.push(event); if (this.events.length > this.maximumEvents) this.events.shift();
        this.listeners.forEach(function(listener) { listener(event); });
        return event;
    }
    wrap(name, replacement) {
        var registry = this;
        return function() { registry.use(name); return replacement.apply(this, arguments); };
    }
    onWarning(listener) { if (typeof listener !== "function") throw new Error("DeprecationRegistry listener must be a function"); var registry = this; this.listeners.add(listener); return function() { registry.listeners.delete(listener); }; }
    report() { return { version: this.version, entries: Array.from(this.entries.values()).map(function(entry) { return Object.assign({}, entry); }), events: this.events.slice() }; }
    clear() { this.events.length = 0; this.callsites.clear(); return this; }
}

export { DeprecationRegistry };
