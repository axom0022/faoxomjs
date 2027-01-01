# M17 XR and spatial hardware

M17 certifies local CPU/headless contracts for WebXR feature negotiation and lifecycle, explicit privacy-aware permissions, normalized gamepad/HID/MIDI data, filtered hand intent, depth and plane integration, haptic adapters, foveation metadata, and bounded frame scheduling.

`XRPermissionPolicy` allowlists features and requires explicit consent for sensitive capabilities such as hand tracking, depth, cameras, passthrough, HID and MIDI. Optional denied features are omitted; denied required features fail closed. Negotiation metadata redacts device identifiers and never promises persistent tracking.

`SpatialInputNormalizer` maps bounded gamepad axes/buttons and HID/MIDI reports into stable profiles without retaining vendor, product or serial identifiers. Applications remain responsible for browser permission prompts and must not use normalized profiles to bypass user consent. `HandIntentFilter` provides bounded smoothing and pinch/point intent over caller-provided joints.

Existing `FaoxomXRRuntime`, WebXR manager, AR, room mesh, depth sensing, plane detection, light estimation, hand tracking, haptics, OffscreenCanvas engine and GPU foveation implementations remain canonical. `XRFramePolicy` provides late-latch deadlines, foveation policy and an explicitly research-only spacewarp scheduling signal. It does not implement or claim a platform compositor.

Permanent certification uses deterministic local mocks. There are no named headset results, physical camera/haptic/HID/MIDI/gamepad results, thermal results, or measured physical motion-to-photon samples. Such results must only be added by a concrete device harness with the device name and physical timing provenance.
