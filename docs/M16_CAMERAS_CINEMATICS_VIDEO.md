# M16 cameras, cinematics, video, and sequencing

M16 certifies local CPU/headless contracts for physical-camera metadata and lens math, bounded camera safety and composition, deterministic sample-accurate sequencing, temporal-history cut signals, and synchronized video/audio render schedules.

`PhysicalCameraProfile` models sensor dimensions, focal length, aperture, focus, shutter angle, ISO, anamorphic squeeze, fisheye and tilt-shift profile selection, lens breathing, aberration metadata, rolling-shutter scanline time, field of view, exposure value, and circle of confusion. Applying a profile updates a compatible perspective camera and attaches explicit metadata. Actual fisheye, aberration, tilt-shift, rolling-shutter and anamorphic shader implementation remains a renderer integration responsibility and is not inferred from metadata alone.

`CameraSafetyRig` bounds speed and acceleration, accepts application-provided collision/SDF sweep adapters, reports collision correction, provides a late-latch pose composition contract, and increments a temporal-history epoch on cuts. `AutomaticCinematicSystem` remains the multi-subject virtual operator and deterministic shot director. Local tests validate composition and sweep response; they do not claim physical VR comfort.

`DeterministicSequencer` stores time as integer samples, provides step and linear keyframe evaluation, emits ordered markers, and explicitly marks camera cuts for temporal-history reset. Snapshot/restore preserves timeline behavior. `MediaRenderQueue` maps every video frame to an audio sample and emits stable color/timecode metadata to caller-provided video, audio and finalization adapters.

Certification does not claim built-in codec/container encoding, calibrated optical output, physical-headset comfort, portal/mirror rendering, or browser/native media-device behavior. Those need concrete renderer, codec, device and platform adapters and remain explicit unavailable-environment exclusions.
