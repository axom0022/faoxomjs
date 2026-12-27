import { StaticDrawUsage } from "./StaticDrawUsage.js";

var floatHalfBuffer = new ArrayBuffer(4), floatHalfFloatView = new Float32Array(floatHalfBuffer), floatHalfIntView = new Uint32Array(floatHalfBuffer);

class BufferAttribute {
    constructor(zacda, zacdb, zacdc) {
        this.array = zacda || new Float32Array;
        this.itemSize = zacdb || 1;
        this.normalized = !!zacdc;
        this.needsUpdate = true;
        this.version = 0;
        this.usage = StaticDrawUsage;
    }
    get count() {
        return this.array.length / this.itemSize;
    }
    getX(zacda) {
        return this.array[zacda * this.itemSize];
    }
    getY(zacda) {
        return this.array[zacda * this.itemSize + 1];
    }
    getZ(zacda) {
        return this.array[zacda * this.itemSize + 2];
    }
    getW(zacda) {
        return this.array[zacda * this.itemSize + 3];
    }
    set(zacda, zacdb) {
        this.array.set(zacda, zacdb || 0);
        this.needsUpdate = true;
        this.version++;
        return this;
    }
    copy(zacda) {
        this.array = new zacda.array.constructor(zacda.array);
        this.itemSize = zacda.itemSize;
        this.normalized = zacda.normalized;
        this.usage = zacda.usage;
        this.needsUpdate = true;
        this.version++;
        return this;
    }
    onUpload(zacda) {
        this._onUpload = zacda;
        return this;
    }
    setUsage(zacda) {
        this.usage = zacda;
        return this;
    }
    setX(zacda, zacdb) {
        this.array[zacda * this.itemSize] = zacdb;
        this.needsUpdate = true;
        this.version++;
        return this;
    }
    setY(zacda, zacdb) {
        this.array[zacda * this.itemSize + 1] = zacdb;
        this.needsUpdate = true;
        this.version++;
        return this;
    }
    setZ(zacda, zacdb) {
        this.array[zacda * this.itemSize + 2] = zacdb;
        this.needsUpdate = true;
        this.version++;
        return this;
    }
    setW(zacda, zacdb) {
        this.array[zacda * this.itemSize + 3] = zacdb;
        this.needsUpdate = true;
        this.version++;
        return this;
    }
    setXY(zacda, zacdb, zacdc) {
        return this.setX(zacda, zacdb).setY(zacda, zacdc);
    }
    setXYZ(zacda, zacdb, zacdc, zacdd) {
        return this.setX(zacda, zacdb).setY(zacda, zacdc).setZ(zacda, zacdd);
    }
    setXYZW(zacda, zacdb, zacdc, zacdd, zacde) {
        return this.setX(zacda, zacdb).setY(zacda, zacdc).setZ(zacda, zacdd).setW(zacda, zacde);
    }
    clone() {
        return new BufferAttribute(new this.array.constructor(this.array), this.itemSize, this.normalized).setUsage(this.usage);
    }
}

function floatToHalf(value) {
    if (Number.isNaN(value)) return 32256;
    if (value === Infinity) return 31744;
    if (value === -Infinity) return 64512;
    floatHalfFloatView[0] = value;
    var bits = floatHalfIntView[0], sign = bits >>> 16 & 32768, exponent = (bits >>> 23 & 255) - 127 + 15, mantissa = bits & 8388607;
    if (exponent <= 0) {
        if (exponent < -10) return sign;
        mantissa = (mantissa | 8388608) >>> 1 - exponent;
        return sign | mantissa + 4096 >>> 13;
    }
    if (exponent >= 31) return sign | 31744;
    return sign | exponent << 10 | mantissa + 4096 >>> 13;
}

function halfToFloat(value) {
    var sign = value & 32768 ? -1 : 1, exponent = value >>> 10 & 31, mantissa = value & 1023;
    if (exponent === 0) return sign * Math.pow(2, -14) * (mantissa / 1024);
    if (exponent === 31) return mantissa ? NaN : sign * Infinity;
    return sign * Math.pow(2, exponent - 15) * (1 + mantissa / 1024);
}

class Float16BufferAttribute extends BufferAttribute {
    constructor(array, itemSize, normalized) {
        var NativeFloat16Array = typeof globalThis.Float16Array === "function" ? globalThis.Float16Array : null;
        var values = typeof array === "number" ? new Array(array).fill(0) : Array.from(array || []), storage;
        if (NativeFloat16Array) storage = new NativeFloat16Array(values); else {
            storage = new Uint16Array(values.length);
            for (var index = 0; index < values.length; index++) storage[index] = floatToHalf(values[index]);
        }
        super(storage, itemSize, normalized);
        this.isFloat16BufferAttribute = true;
        this.usesNativeFloat16Array = !!NativeFloat16Array;
    }
    _read(index) { return this.usesNativeFloat16Array ? this.array[index] : halfToFloat(this.array[index]); }
    _write(index, value) { this.array[index] = this.usesNativeFloat16Array ? value : floatToHalf(value); this.needsUpdate = true; this.version++; return this; }
    getX(index) { return this._read(index * this.itemSize); }
    getY(index) { return this._read(index * this.itemSize + 1); }
    getZ(index) { return this._read(index * this.itemSize + 2); }
    getW(index) { return this._read(index * this.itemSize + 3); }
    setX(index, value) { return this._write(index * this.itemSize, value); }
    setY(index, value) { return this._write(index * this.itemSize + 1, value); }
    setZ(index, value) { return this._write(index * this.itemSize + 2, value); }
    setW(index, value) { return this._write(index * this.itemSize + 3, value); }
    set(values, offset) { offset = offset || 0; for (var index = 0; index < values.length; index++) this._write(offset + index, values[index]); return this; }
    clone() { var values = new Array(this.array.length); for (var index = 0; index < values.length; index++) values[index] = this._read(index); return new Float16BufferAttribute(values, this.itemSize, this.normalized).setUsage(this.usage); }
}

export { BufferAttribute, Float16BufferAttribute, floatToHalf, halfToFloat };
