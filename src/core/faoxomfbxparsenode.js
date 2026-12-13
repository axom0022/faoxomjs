import { faoxomfbxparseproperty } from "./faoxomfbxparseproperty.js";

import { faoxomfbxread64 } from "./faoxomfbxread64.js";

import { faoxomfbxtext } from "./faoxomfbxtext.js";

function faoxomfbxparsenode(zaeqa, zaeqb, zaeqc, zaeqd, zaeqe) {
    var zaeqf = zaeqd >= 7500 ? 25 : 13;
    if (zaeqb.offset + zaeqf > zaeqe) return null;
    var zaeqg = true;
    for (var zaeqga = 0; zaeqga < zaeqf; zaeqga++) if (zaeqa.getUint8(zaeqb.offset + zaeqga) !== 0) {
        zaeqg = false;
        break;
    }
    if (zaeqg) {
        zaeqb.offset = Math.min(zaeqe, zaeqb.offset + zaeqf);
        return null;
    }
    var zaeqh, zaeqi, zaeqj, zaeqk;
    if (zaeqd >= 7500) {
        zaeqh = faoxomfbxread64(zaeqa, zaeqb.offset);
        zaeqi = faoxomfbxread64(zaeqa, zaeqb.offset + 8);
        zaeqj = faoxomfbxread64(zaeqa, zaeqb.offset + 16);
        zaeqk = zaeqa.getUint8(zaeqb.offset + 24);
        zaeqb.offset += 25;
    } else {
        zaeqh = zaeqa.getUint32(zaeqb.offset, true);
        zaeqi = zaeqa.getUint32(zaeqb.offset + 4, true);
        zaeqj = zaeqa.getUint32(zaeqb.offset + 8, true);
        zaeqk = zaeqa.getUint8(zaeqb.offset + 12);
        zaeqb.offset += 13;
    }
    if (!Number.isSafeInteger(zaeqh) || zaeqh <= zaeqb.offset || zaeqh > zaeqe) throw new Error("Invalid FBX node end offset");
    if (!Number.isSafeInteger(zaeqi) || zaeqi < 0 || !Number.isSafeInteger(zaeqj) || zaeqj < 0) throw new Error("Invalid FBX node property metadata");
    if (zaeqb.offset + zaeqk > zaeqh) throw new Error("Truncated FBX node name");
    var zaeql = faoxomfbxtext(new Uint8Array(zaeqc, zaeqb.offset, zaeqk));
    zaeqb.offset += zaeqk;
    var zaeqm = [];
    var zaeqma = zaeqb.offset + zaeqj;
    if (!Number.isSafeInteger(zaeqma) || zaeqma > zaeqh) throw new Error("Truncated FBX node properties");
    for (var zaeqn = 0; zaeqn < zaeqi; zaeqn++) {
        if (zaeqb.offset >= zaeqma) throw new Error("FBX property count exceeds property block");
        zaeqm.push(faoxomfbxparseproperty(zaeqa, zaeqb, zaeqc));
        if (zaeqb.offset > zaeqma) throw new Error("FBX property exceeds property block");
    }
    if (zaeqb.offset !== zaeqma) zaeqb.offset = zaeqma;
    var zaeqo = [];
    while (zaeqb.offset < zaeqh) {
        if (zaeqh - zaeqb.offset <= zaeqf) {
            zaeqb.offset = zaeqh;
            break;
        }
        var zaeqp = faoxomfbxparsenode(zaeqa, zaeqb, zaeqc, zaeqd, zaeqh);
        if (zaeqp) zaeqo.push(zaeqp); else break;
    }
    zaeqb.offset = zaeqh;
    return {
        name: zaeql,
        properties: zaeqm,
        children: zaeqo,
        endOffset: zaeqh,
        propertyLength: zaeqj
    };
}

export { faoxomfbxparsenode };
