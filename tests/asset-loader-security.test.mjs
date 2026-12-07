import assert from "node:assert/strict";
import { AssetLoader } from "../src/loaders/AssetLoader.js";

const locked = new AssetLoader();
assert.throws(() => locked.decoderResourceURL("https://cdn.example/decoder.js"), /disabled/);

const trusted = new AssetLoader({
  allowRemoteDecoders: true,
  trustedDecoderOrigins: ["https://cdn.example"]
});
assert.equal(trusted.decoderResourceURL("https://cdn.example/decoder.js"), "https://cdn.example/decoder.js");
assert.throws(() => trusted.decoderResourceURL("https://other.example/decoder.js"), /not trusted/);
assert.throws(() => trusted.decoderResourceURL("http://cdn.example/decoder.js"), /require HTTPS/);
assert.throws(() => trusted.decoderResourceURL("https://user:secret@cdn.example/decoder.js"), /must not contain credentials/);
assert.throws(() => trusted.decoderResourceURL("/relative-decoder.js"), /must be absolute/);

console.log("Asset loader remote-decoder security passed");
