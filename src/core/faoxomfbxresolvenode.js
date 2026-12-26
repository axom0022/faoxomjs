import { faoxomfbxdecodearray } from "./faoxomfbxdecodearray.js";

async function faoxomfbxresolvenode(zaeua, zaeub, zaeuc, zaeud) {
    var zaeue = [], zaeuf = function(zaeua) {
        for (var zaeub = 0; zaeub < zaeua.properties.length; zaeub++) if (zaeua.properties[zaeub] && zaeua.properties[zaeub].type && zaeua.properties[zaeub].value === null) zaeue.push({ property: zaeua.properties[zaeub], value: null, error: null });
        for (var zaeuc = 0; zaeuc < zaeua.children.length; zaeuc++) zaeuf(zaeua.children[zaeuc]);
    };
    zaeuf(zaeua);
    var zaeug = Math.max(1, Math.min(32, Number(zaeud && zaeud.maximumConcurrency || zaeud || 6) | 0)), zaeuh = 0;
    async function zaeui() {
        while (true) {
            var zaeuj = zaeuh++; if (zaeuj >= zaeue.length) return;
            var zaeuk = zaeue[zaeuj];
            try { zaeuk.value = await faoxomfbxdecodearray(zaeuk.property, zaeub, zaeuc); } catch (zaeul) { zaeuk.error = zaeul; }
        }
    }
    var zaeum = [], zaeun = Math.min(zaeug, zaeue.length);
    for (var zaeuo = 0; zaeuo < zaeun; zaeuo++) zaeum.push(zaeui());
    await Promise.all(zaeum);
    for (var zaeup = 0; zaeup < zaeue.length; zaeup++) { if (zaeue[zaeup].error) throw zaeue[zaeup].error; zaeue[zaeup].property.value = zaeue[zaeup].value; }
    return zaeua;
}

export { faoxomfbxresolvenode };
