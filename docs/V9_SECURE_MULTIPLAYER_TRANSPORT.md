# FaoxomJS v9 secure multiplayer transport

## WebSocket transport

`WebSocketMultiplayerTransport` provides a browser-compatible adapter with pre-open queueing, bounded packet sizes, listener lifecycle, byte/packet statistics, and injected WebSocket implementations for non-browser runtimes. Oversized incoming packets are dropped before parsing.

## Authenticated packet channel

`SecurePacketChannel` wraps any Faoxom transport with:

- canonical deterministic packet serialization;
- explicit protocol version, session, sender, sequence, timestamp, type, and payload fields;
- asynchronous signing and verification providers;
- replay-window protection;
- clock-skew expiration;
- packet-size bounds before JSON parsing;
- per-type payload validators;
- token-bucket rate limiting;
- constant-work string signature comparison;
- rejection statistics by cause.

Signature verification and schema validation occur before sequence-window mutation, preventing unauthenticated high-sequence packets from advancing replay state.

`createHMACPacketAuth()` provides Web Crypto HMAC-SHA-256 signing and verification. Applications should provision keys through a secure deployment mechanism and must not place secrets in source code or URLs.

`SecureMultiplayerTransportAdapter` exposes an authenticated channel through the ordinary `send/subscribe` contract, allowing `ZeroConfigMultiplayer` to use it without a second protocol implementation.

## Server authority

`MultiplayerAuthorityPolicy` tracks authenticated peers, roles, entity ownership, claims/releases, per-peer rate limits, and application validation. Non-server peers cannot mutate entities they do not own.

TLS termination, account authentication, key rotation, matchmaking, relay infrastructure, denial-of-service protection at the network edge, and anti-cheat simulation remain deployment responsibilities.
