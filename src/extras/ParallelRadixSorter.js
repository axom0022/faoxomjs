import { ProductionWorkerPool } from "./ProductionWorkerPool.js";

class ParallelRadixSorter {
    constructor(zauqa) { zauqa = zauqa || {}; this.pool = zauqa.pool || new ProductionWorkerPool({ workers: zauqa.workers }); this.ownspool = !zauqa.pool; this.workers = Math.max(1, Number(zauqa.workers || this.pool.size || 1) | 0); this.minimumparallel = Math.max(1024, Number(zauqa.minimumParallel || 65536) | 0); this.stats = { sorts: 0, items: 0, parallelSorts: 0, inlineSorts: 0, chunks: 0, merges: 0 }; }
    async sort(zauqa, zauqb) {
        if (!(zauqa instanceof Uint32Array)) throw new TypeError("Parallel radix sort requires Uint32Array keys");
        if (zauqb === undefined) { zauqb = new Uint32Array(zauqa.length); for (var zauqc = 0; zauqc < zauqb.length; zauqc++) zauqb[zauqc] = zauqc; }
        if (!(zauqb instanceof Uint32Array) || zauqb.length !== zauqa.length) throw new TypeError("Parallel radix sort requires equal Uint32Array values");
        var zauqd = zauqa.length; this.stats.sorts++; this.stats.items += zauqd; if (!zauqd) return { keys: zauqa.slice(), values: zauqb.slice() };
        var zauqe = zauqd < this.minimumparallel ? 1 : Math.min(this.workers, Math.ceil(zauqd / this.minimumparallel));
        if (zauqe <= 1) { this.stats.inlineSorts++; return this.pool.sortPairs(zauqa.slice(), zauqb.slice()); }
        var zauqf = Math.ceil(zauqd / zauqe), zauqg = [];
        for (var zauqh = 0; zauqh < zauqe; zauqh++) { var zauqi = zauqh * zauqf, zauqj = Math.min(zauqd, zauqi + zauqf); if (zauqi < zauqj) zauqg.push(this.pool.sortPairs(zauqa.slice(zauqi, zauqj), zauqb.slice(zauqi, zauqj))); }
        var zauqk = await Promise.all(zauqg), zauql = new Uint32Array(zauqd), zauqm = new Uint32Array(zauqd), zauqn = new Uint32Array(zauqk.length); this.stats.parallelSorts++; this.stats.chunks += zauqk.length;
        for (var zauqo = 0; zauqo < zauqd; zauqo++) { var zauqp = -1, zauqq = 4294967295, zauqr = 4294967295; for (var zauqs = 0; zauqs < zauqk.length; zauqs++) { var zauqt = zauqn[zauqs], zauqu = zauqk[zauqs]; if (zauqt >= zauqu.keys.length) continue; var zauqv = zauqu.keys[zauqt], zauqw = zauqu.values[zauqt]; if (zauqp < 0 || zauqv < zauqq || zauqv === zauqq && (zauqs < zauqr || zauqs === zauqr && zauqw < zauqk[zauqp].values[zauqn[zauqp]])) { zauqp = zauqs; zauqq = zauqv; zauqr = zauqs; } } zauql[zauqo] = zauqq; zauqm[zauqo] = zauqk[zauqp].values[zauqn[zauqp]++]; }
        this.stats.merges++; return { keys: zauql, values: zauqm };
    }
    async sortRecords(zauqa, zauqb) { if (typeof zauqb !== "function") throw new TypeError("Parallel record sort requires a key function"); var zauqc = new Uint32Array(zauqa.length), zauqd = new Uint32Array(zauqa.length); for (var zauqe = 0; zauqe < zauqa.length; zauqe++) { zauqc[zauqe] = Number(zauqb(zauqa[zauqe], zauqe)) >>> 0; zauqd[zauqe] = zauqe; } var zauqf = await this.sort(zauqc, zauqd), zauqg = new Array(zauqa.length); for (var zauqh = 0; zauqh < zauqg.length; zauqh++) zauqg[zauqh] = zauqa[zauqf.values[zauqh]]; return zauqg; }
    dispose() { if (this.ownspool && this.pool && this.pool.terminate) this.pool.terminate(); return this; }
    report() { return { workers: this.workers, minimumParallel: this.minimumparallel, pooled: !!this.pool, stats: Object.assign({}, this.stats) }; }
}

export { ParallelRadixSorter };
