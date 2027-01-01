# M13 production audio

M13 certifies deterministic local CPU/headless contracts for sample-accurate DSP, synthesis, mastering analysis, geometry acoustics, and shared audio transport.

`SampleAccurateDSPGraph` schedules parameter changes at integer sample positions and provides bounded offline rendering for oscillators, gain, low-pass filtering, compression, delay, and output nodes. Graph state is serializable. `PolyphonicSynthesizer` supplies bounded voice allocation, deterministic stealing, oscillator waveforms, and ADSR envelopes. `MasteringAnalyzer` reports RMS, integrated loudness, sample peak and clipping, and applies bounded loudness normalization with a peak ceiling. These are deterministic analytical mastering contracts, not certification against every broadcast standard or commercial mastering suite.

`GeometryAcousticsModel` supplies direct and first-order reflection paths, frequency-dependent absorption, spherical occlusion, delays, and impulse-response construction. Existing `AcousticRayTracer` remains the detailed geometry implementation for BVH tracing, reflections, diffraction approximation, phase, binaural impulse responses, and dynamic geometry. No claim is made for universal wave-equation fidelity.

`SharedAudioRingBuffer` defines stable interleaved sample and index layouts suitable for AudioWorklet or native adapters, with explicit overrun and underrun accounting. Existing `AudioEngine` and `SpatialAudioSystem` remain the browser playback and HRTF integration layers.

Permanent certification is local CPU/headless at 48 kHz and covers exact scheduling, oscillator frequency, voice stealing, loudness and peak bounds, acoustic path delays, impulse responses, geometry-ray integration, state round trips, render limits, and ring-buffer failure accounting. No physical audio device is exposed, so device latency, driver behavior, microphone capture, and loudspeaker output remain excluded.
