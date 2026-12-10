# v9 AudioEngine

`AudioEngine` provides one lifecycle owner for a Web Audio context, master output, named buses, decoded-buffer cache, and `SpatialAudioSystem` instances.

Default buses are `music`, `sfx`, and `voice`. Applications can create, remove, mute, and independently control additional buses. `load()` fetches and decodes an audio resource; `decode()` accepts an `ArrayBuffer` or typed-array view. `resume()` should be called from a user gesture where browser autoplay policy requires it.

Spatial systems can be routed to the master output or a named bus:

```js
const audio = new AudioEngine();
await audio.resume();
const spatial = audio.createSpatialSystem({ bus: "sfx" });
```

`createStream()` routes an `HTMLMediaElement` through a named bus without decoding the entire resource. The returned handle supports play, pause, seek, and deterministic disconnection. Browser autoplay, CORS, codecs, buffering, and seeking remain media-element policies.

`loadWorklet()` registers an AudioWorklet module. `createWorklet()` creates and routes a processor node; non-browser and test environments can inject `workletNodeFactory`.

`dispose()` disconnects owned buses, spatial systems, streams, and worklets. It does not close an injected context because that context may be shared by the application. Codec-specific adaptive-streaming manifests and DRM remain application/provider responsibilities.
