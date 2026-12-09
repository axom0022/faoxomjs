import assert from "node:assert/strict";
import { GeospatialCamera, ecefToGeodetic, geodeticToECEF } from "../src/camera/GeospatialCamera.js";
import { Vector3 } from "../src/math/Vector3.js";

const beirut = { latitude: 33.8938, longitude: 35.5018, height: 42 };
const ecef = geodeticToECEF(beirut.latitude, beirut.longitude, beirut.height);
const roundTrip = ecefToGeodetic(ecef[0], ecef[1], ecef[2]);
assert.ok(Math.abs(roundTrip.latitude - beirut.latitude) < 1e-9);
assert.ok(Math.abs(roundTrip.longitude - beirut.longitude) < 1e-9);
assert.ok(Math.abs(roundTrip.height - beirut.height) < 1e-5);

const camera = new GeospatialCamera({ ...beirut, originLatitude: beirut.latitude, originLongitude: beirut.longitude, originHeight: beirut.height });
assert.ok(camera.position.length() < 1e-6);
camera.setGeodeticPosition(beirut.latitude + .001, beirut.longitude + .001, beirut.height + 100);
assert.ok(camera.position.x > 0);
assert.ok(camera.position.z < 0);
assert.ok(camera.position.y > 99);
const localECEF = camera.localToECEF(camera.position);
assert.ok(Math.hypot(localECEF[0] - camera.ecef[0], localECEF[1] - camera.ecef[1], localECEF[2] - camera.ecef[2]) < 1e-6);

const before = camera.getGeodeticPosition();
camera.rebaseToCamera();
assert.ok(camera.position.length() < 1e-6);
assert.deepEqual(camera.getGeodeticPosition(), before);
assert.throws(() => geodeticToECEF(91, 0, 0), /latitude/);
assert.throws(() => camera.localToECEF(new Vector3(NaN, 0, 0)), /./);

console.log("v9 geospatial camera: ok");
