# ADR 0001: npm workspaces and transactional catalog relationships

Status: Accepted for this implementation

## Context

The repository contained an Expo frontend and Express backend with separate dependency installs, no unified checks and contradictory/unprotected relationship updates. Existing clients use singular action-style API routes. The old data can contain orphan units after parent deletion.

## Decision

Use npm workspaces with `apps/mobile` and `apps/api`, one root lockfile and root orchestration. Preserve framework major versions and HTTP paths. Keep independently deployable application boundaries; do not introduce a shared package without a concrete need.

Require project-based units to inherit developer and zone. Reject parent deletion and project reassignment when dependents exist. Use MongoDB replica-set transactions with common parent writes to protect those invariants against races. Permit missing OLD parents during orphan cleanup, never missing selected NEW parents.

Keep USD as the legacy price default and add explicit supported currency. Suppress project starting-price comparison when currencies differ; no automatic conversion or invented Egyptian transaction rules.

## Alternatives and consequences

- Turborepo/Nx would add task-cache/tooling complexity without a current need; npm scripts are sufficient for two applications.
- Separate lockfiles do not provide a unified reproducible install; one root lockfile is easier to maintain.
- Read-check-delete without parent writes permits write skew; a reproduced test created a unit pointing to a deleted project. The selected design requires MongoDB replica set/sharded topology and introduces contention on frequently edited parents.
- Cascading deletion could silently destroy inventory. Explicit removal of children first is safer for an administrator catalog.
- Propagating project reassignment to all units would change their classification en masse. Blocking reassignment while units exist makes the intended correction explicit.
- USD compatibility does not establish the currency of old records. Operators must audit and confirm historical data before using the catalog for decisions.
