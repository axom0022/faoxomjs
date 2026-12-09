# v9 AudioEngine

`AudioEngine` provides one lifecycle owner for a Web Audio context, master output, named buses, decoded-buffer cache, and `SpatialAudioSystem` instances.

Default buses are `music`, `sfx`, and `voice`. Applications can create, remove, mute, and independently control additional buses. `load()` fetches and decodes an audio resource; `decode()` accepts an `ArrayBuffer` or typed-array view. `resume()` should be called from a user gesture where browser autoplay policy requires it.

Spatial systems can be routed to the master output or a named bus:

```js
const audio = new AudioEngine();
await audio.resume();
const spatial = audio.createSpatialSystem({ bus: "sfx" });
```

`dispose()` disconnects owned buses and spatial systems. It does not close an injected context because that context may be shared by the application.

Streaming media-element sources, AudioWorklet loading, and codec-specific adaptive streaming remain application/provider responsibilities.
