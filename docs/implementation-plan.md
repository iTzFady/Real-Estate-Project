# Monorepo and catalog correctness

## Scope and assumptions

The initial monorepo pass retained SDK 54; the subsequent release pass upgrades to SDK 58. Preserve Express/Mongoose, existing API paths, and ordinary-user browsing/admin catalog editing. Treat the existing product as a project-based sale catalog. It does not execute sales, collect funds, verify ownership, or manage leases. Market-specific requirements remain explicit product decisions.

## Acceptance criteria

- One npm workspace install and root lockfile; `apps/mobile` and `apps/api` retain separate deployable runtimes.
- Stable authentication/client effects; nearby search consumes the API envelope correctly.
- Valid project/developer/zone references, positive price, valid coordinates, allowlisted updates.
- No dangling references through concurrent application writes. Parent changes/deletion and child creation use replica-set transactions with shared parent writes.
- Regression tests exercise HTTP routes against an isolated MongoDB replica set, including authorization, invalid inputs, relationships and geospatial results.
- README, architecture decision, domain guide, API reference, setup/operations, data migration/audit, and test/risk report match implementation.

## Order

1. Workspace layout, scripts, environment examples and testable API startup.
2. Reproduce catalog failures; implement validation, transactional integrity, safe uploads and authentication fixes.
3. Repair mobile integration and validate bundling/lint.
4. Document domain choices, API and operations; run checks and review changes.

## Boundaries

Do not read/modify production data or deploy. Audit existing data read-only and document repair decisions. Do not invent taxes, commission schedules, rental workflows or legal compliance claims. Do not claim a bug-free system; report tested behavior and remaining limits.

## Follow-up scope from user

Production hardening, automatic Android preview APKs, separate signed production configuration, optional read-only demo, cohesive responsive interface/motion, and measured frontend/backend performance improvements. Keep all original API representations compatible while introducing opt-in summary/compact reads.
