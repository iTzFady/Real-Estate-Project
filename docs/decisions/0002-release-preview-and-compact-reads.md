# ADR 0002: Release previews, SDK alignment and compact catalog reads

Status: Accepted for the production/UI/performance follow-up

This supersedes ADR 0001's temporary decision to retain framework major versions. Workspace/application boundaries and transactional write rules remain unchanged.

## Context

The user requested production preparation, automatic builds for testers, a polished animated interface and frontend/backend performance work. SDK 54 had known transitive advisories. Project browse responses embedded hundreds of child units; initial mobile list views also mounted a map per property card. External hosting/signing credentials were not supplied.

## Decision

Upgrade to SDK 58 with its compatible React/React Native/native modules and align/deduplicate the workspace graph. Keep a blocking high-severity audit. Use GitHub Actions native generation/Gradle to build standalone Android previews with a separate package/test key, and a separate manually triggered EAS production profile for the real signing identity.

Default previews to a clearly marked, read-only local sample catalog when no API URL is configured. A live preview requires an HTTPS backend/readiness check. Demo transport never falls through to a network backend; production configuration rejects demo mode. Optional public release publication has a separate least-privilege job and is off by default.

Add opt-in summary/compact reads while retaining legacy response contracts. Aggregate project counts/prices without returning child arrays; fetch related records with bounded pages. Share responsive card/detail/auth components, remove maps from lists, cache images and respect reduced motion.

Use existing MongoDB infrastructure for shared login counters and token revocation rather than adding Redis. Fixed windows trade boundary bursts/NAT sharing for a simple, inspectable deployment; this limit is explicit in operations. Serialize client token storage and guard logout/401 removal by token identity so asynchronous old requests cannot erase new sessions.

## Consequences

Native generation and full build verification are necessary after the SDK change. Preview signing is intentionally unsuitable for production. Store distribution and live hosting still require owner configuration/device checks. The browser build is a client SPA with route chunks; a public SEO listing site would need a separate rendering decision.

Payload regression tests and a fixed disposable benchmark demonstrate the read change. No cache is introduced for catalog/permission state, avoiding a new invalidation contract. Local latency gains are not a production SLO. MongoDB auth counters/revocations add reads/writes and require TTL indexes; production monitoring must cover those operations.
