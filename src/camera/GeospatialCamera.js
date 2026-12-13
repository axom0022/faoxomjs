import { PerspectiveCamera } from "./PerspectiveCamera.js";

const WGS84_A = 6378137;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = WGS84_F * (2 - WGS84_F);

function geodeticToECEF(latitude, longitude, height = 0, target = new Float64Array(3)) {
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new RangeError("latitude must be between -90 and 90 degrees");
    if (!Number.isFinite(longitude)) throw new TypeError("longitude must be finite");
    if (!Number.isFinite(height)) throw new TypeError("height must be finite");
    const lat = latitude * Math.PI / 180;
    const lon = longitude * Math.PI / 180;
    const sinLat = Math.sin(lat);
    const cosLat = Math.cos(lat);
    const radius = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
    target[0] = (radius + height) * cosLat * Math.cos(lon);
    target[1] = (radius + height) * cosLat * Math.sin(lon);
    target[2] = (radius * (1 - WGS84_E2) + height) * sinLat;
    return target;
}

function ecefToGeodetic(x, y, z, target = {}) {
    if (![x, y, z].every(Number.isFinite)) throw new TypeError("ECEF coordinates must be finite");
    const longitude = Math.atan2(y, x);
    const p = Math.hypot(x, y);
    let latitude = Math.atan2(z, p * (1 - WGS84_E2));
    let height = 0;
    for (let iteration = 0; iteration < 10; iteration++) {
        const sinLat = Math.sin(latitude);
        const radius = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
        height = Math.abs(Math.cos(latitude)) > 1e-12 ? p / Math.cos(latitude) - radius : Math.abs(z) - radius * (1 - WGS84_E2);
        const next = Math.atan2(z, p * (1 - WGS84_E2 * radius / (radius + height)));
        if (Math.abs(next - latitude) < 1e-13) { latitude = next; break; }
        latitude = next;
    }
    target.latitude = latitude * 180 / Math.PI;
    target.longitude = longitude * 180 / Math.PI;
    target.height = height;
    return target;
}

class GeospatialCamera extends PerspectiveCamera {
    constructor(options = {}) {
        super(options.fov, options.aspect, options.near, options.far);
        this.type = "GeospatialCamera";
        this.isGeospatialCamera = true;
        this.ellipsoid = "WGS84";
        this.origin = {
            latitude: Number(options.originLatitude ?? options.latitude ?? 0),
            longitude: Number(options.originLongitude ?? options.longitude ?? 0),
            height: Number(options.originHeight ?? options.height ?? 0)
        };
        this.originECEF = new Float64Array(3);
        this.ecef = new Float64Array(3);
        this.geodetic = { latitude: this.origin.latitude, longitude: this.origin.longitude, height: this.origin.height };
        this.setOrigin(this.origin.latitude, this.origin.longitude, this.origin.height, false);
        this.setGeodeticPosition(Number(options.latitude ?? this.origin.latitude), Number(options.longitude ?? this.origin.longitude), Number(options.height ?? this.origin.height));
    }
    setOrigin(latitude, longitude, height = 0, preservePosition = true) {
        const current = preservePosition ? { ...this.geodetic } : null;
        geodeticToECEF(latitude, longitude, height, this.originECEF);
        this.origin.latitude = latitude;
        this.origin.longitude = longitude;
        this.origin.height = height;
        if (current) this.setGeodeticPosition(current.latitude, current.longitude, current.height);
        return this;
    }
    setGeodeticPosition(latitude, longitude, height = 0) {
        geodeticToECEF(latitude, longitude, height, this.ecef);
        this.geodetic.latitude = latitude;
        this.geodetic.longitude = longitude;
        this.geodetic.height = height;
        return this.updateLocalPosition();
    }
    setECEFPosition(x, y, z) {
        this.ecef[0] = x;
        this.ecef[1] = y;
        this.ecef[2] = z;
        ecefToGeodetic(x, y, z, this.geodetic);
        return this.updateLocalPosition();
    }
    updateLocalPosition() {
        const lat = this.origin.latitude * Math.PI / 180;
        const lon = this.origin.longitude * Math.PI / 180;
        const dx = this.ecef[0] - this.originECEF[0];
        const dy = this.ecef[1] - this.originECEF[1];
        const dz = this.ecef[2] - this.originECEF[2];
        const east = -Math.sin(lon) * dx + Math.cos(lon) * dy;
        const north = -Math.sin(lat) * Math.cos(lon) * dx - Math.sin(lat) * Math.sin(lon) * dy + Math.cos(lat) * dz;
        const up = Math.cos(lat) * Math.cos(lon) * dx + Math.cos(lat) * Math.sin(lon) * dy + Math.sin(lat) * dz;
        this.position.set(east, up, -north);
        return this;
    }
    localToECEF(position, target = new Float64Array(3)) {
        if (!position || ![position.x, position.y, position.z].every(Number.isFinite)) throw new TypeError("local position must contain finite x, y, and z values");
        const east = position.x;
        const north = -position.z;
        const up = position.y;
        const lat = this.origin.latitude * Math.PI / 180;
        const lon = this.origin.longitude * Math.PI / 180;
        target[0] = this.originECEF[0] - Math.sin(lon) * east - Math.sin(lat) * Math.cos(lon) * north + Math.cos(lat) * Math.cos(lon) * up;
        target[1] = this.originECEF[1] + Math.cos(lon) * east - Math.sin(lat) * Math.sin(lon) * north + Math.cos(lat) * Math.sin(lon) * up;
        target[2] = this.originECEF[2] + Math.cos(lat) * north + Math.sin(lat) * up;
        return target;
    }
    getGeodeticPosition(target = {}) { return Object.assign(target, this.geodetic); }
    getECEFPosition(target = new Float64Array(3)) { target.set(this.ecef); return target; }
    rebaseToCamera() { return this.setOrigin(this.geodetic.latitude, this.geodetic.longitude, this.geodetic.height, true); }
}

export { GeospatialCamera, WGS84_A, WGS84_F, WGS84_E2, geodeticToECEF, ecefToGeodetic };
