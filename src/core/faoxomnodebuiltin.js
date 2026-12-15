async function faoxomnodebuiltin(zaepa) {
    if (typeof process === "undefined" || !process.versions || !process.versions.node) throw new Error("Node built-in modules are unavailable in this runtime");
    var zaepb = "node:" + zaepa;
    return import(zaepb);
}

export { faoxomnodebuiltin };
