# Predictive networking and state proofs

`PredictiveStateChannel` runs deterministic local input prediction, stores bounded tick snapshots, and creates a hash chain over previous proof, input, tick, and resulting state. Authoritative updates compare against predicted snapshots; mismatches restore authoritative state and replay every unacknowledged input in stable tick/sequence order.

Packets encode structural state deltas against a declared base tick and carry state, proof, and packet hashes. Receivers verify packet integrity and reconstructed state before accepting a snapshot. Missing bases can be handled with full-state packets.

A remote snapshot buffer provides numeric interpolation for rendering behind the simulation head. Simulation state remains discrete and authoritative; interpolation never mutates prediction history.

The channel is transport-neutral and can run over WebRTC data channels, WebSockets, or application relays. Hashes establish deterministic integrity and divergence detection, not cryptographic sender identity unless packets are additionally signed.
