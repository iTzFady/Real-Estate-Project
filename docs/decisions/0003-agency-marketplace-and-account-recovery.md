# ADR 0003: Separate agency advertisements from legacy project inventory

## Status

Accepted for implementation; operational launch still subject to the launch checklist.

## Date

2026-12-02

## Context

The product is intended for multiple agencies across countries. The original unit model requires a project, developer and zone and has a global administrator role. Retrofitting that model with inferred agency ownership would expose old data incorrectly and exclude standalone resale/rental properties. Staff removal and suspension can race against publication and lead edits.

## Decision

Add a separate `/api/marketplace` module with Agency, Listing, Inquiry, InquiryActivity and metadata-only AuditEvent collections. Preserve legacy APIs and records. Agency memberships are current database facts; platform administrators approve agencies but do not inherit private lead access. All tenant writes and audit/activity inserts run in a replica-set transaction and touch a common agency record so revocation and suspension serialize with writes. Version fields prevent stale client edits.

Store explicit country, currency, asking price in integer minor units and rental period. Enable only named production countries. Do not convert money or infer tax/commission/legal rules. First release has one country per agency and at most one owned agency per account; these are documented product constraints.

Keep full private inquiry activity in a separately indexed, paginated collection. Retain only20 recent embedded entries for compatibility and return5 in inbox summaries. Lazily backfill older embedded history within the next successful write transaction. This avoids both large inbox payloads and a history cap that locks a live lead.

Add purpose-bound, hashed, expiring single-use account tokens and a durable encrypted email outbox. Resend is accessed through its HTTPS REST API with timeout, idempotency key, lease and retries. A successful reset increments the user's session version and invalidates sibling reset tokens. Email verification is required for production marketplace writes. Provider/domain configuration is mandatory at production startup; no real email was sent during local verification.

Root tooling declares the same Expo Router version as the mobile workspace so the hoisted Expo CLI/router-server can resolve its runtime router imports. A resolution regression test covers the development-server failure found during this change.

## Alternatives considered

Adding an agency field to every legacy unit would force guessing ownership and currency scale during migration. Replacing the database/runtime would expand risk without improving the immediate business workflow. JWT-only tenant roles would remain valid after staff revocation. A shared unversioned save endpoint would allow silent overwrites. Embedded unbounded lead history would eventually exceed useful mobile payload sizes and document limits.

## Consequences

The marketplace has clear ownership and confidentiality boundaries, but there are two catalog concepts to explain during migration. Common-agency writes favor correctness and may limit throughput in an unusually busy agency; profile real traffic before changing that mechanism. A legacy database audit is insufficient to migrate listings: people must confirm agency authority, country, availability and price scale.

Production email needs a verified sender and deployed SPA; multi-country legal/operational readiness remains external. Privacy retention, export and erasure need a reviewed operator process; no automatic legal-compliance claim or self-service deletion is introduced. See [marketplace guide](../marketplace.md) and [launch gates](../launch-checklist.md).
