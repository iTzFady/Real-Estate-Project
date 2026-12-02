# Migration from the original repository

## Repository layout

| Old path               | New path                                               |
| ---------------------- | ------------------------------------------------------ |
| `real-estate-app/`     | `apps/mobile/`                                         |
| `real-estate-backend/` | `apps/api/`                                            |
| Separate app lockfiles | Single root `package-lock.json`                        |
| `node app.js`          | `npm start --workspace @real-estate/api` (`server.js`) |

The Express routes remain unchanged. Update editor tasks, CI/deployment working directories and hosting configuration to the new workspace paths. Install with root `npm ci`. After preserving local environment files, remove stale old-directory installations if they remain on your machine; do not merge independent app lockfiles back into the workspace.

Copy your previous backend environment to `apps/api/.env` and client environment to `apps/mobile/.env.local`. Require a strong JWT secret and a transaction-capable database. If the previous database is standalone, back it up and configure a replica set or migrate to a managed replica-set cluster before starting the new API.

## Upload migration

The previous upload destinations were relative to the shell's working directory. Find the actual directory used in your old deployment (commonly `real-estate-backend/uploads`, sometimes a repository-root `uploads`). Copy it into `apps/api/uploads`, or configure `UPLOAD_DIR` to keep the old persistent directory mounted in place. Preserve its nested relative paths.

The old zone upload route wrote into `uploads/developers`; existing zone images may legitimately reference that path. Keep those files. New zone uploads use `uploads/zones`. Do not blindly move old zone images without changing every affected database path and considering cached clients.

New paths are stored as `uploads/<resource>/<uuid>.<extension>` without an absolute filesystem location. Static serving maps `/uploads` to the configured physical upload root.

## Read-only data audit

Back up first, pause catalog writers during the final audit/repair window and run:

```bash
npm run audit:data --workspace @real-estate/api
```

The script connects to the configured `MONGO_URL` with automatic index/collection creation disabled. It reads raw documents, reports only collection/ID/problem codes and never writes repairs. Raw reads matter because Mongoose's default USD would conceal a missing historical currency. Exit code 0 means no checks reported issues, 1 means issues were found, 2 means the audit could not complete.

It checks project parent existence; missing/mismatched unit references; missing/invalid currencies; nonpositive/nonfinite/oversized prices; invalid/missing GeoJSON coordinates; missing unit image fields; nonnormalized user email and collisions after trim/lowercasing. It does not prove image file existence, ownership, accuracy, completeness of descriptive fields or legal correctness. It is an integrity triage tool, not a complete migration or appraisal.

## Repair decisions

1. Resolve email normalization collisions manually before changing existing addresses. Confirm which account owns each identity; do not merge accounts based solely on a matching normalized address. Existing unique indexes alone do not prevent historical mixed-case accounts.
2. Identify the real project/developer/zone for each orphan or contradictory unit. Move a legacy orphan through the API into a valid project when confirmed, or delete it if intentionally removing it. Do not fabricate parent entities to make tests pass.
3. Confirm each asking price and currency with the inventory owner. Legacy USD display is not evidence that an amount was entered in USD. Add explicit confirmed currency values; never silently reinterpret amount or exchange currency.
4. Correct invalid coordinates from a reliable property location source; retain `[longitude, latitude]`. Invalid geospatial data may prevent the 2dsphere index from building at startup.
5. Verify the upload files and image paths on staging, including legacy zone assets in the developers folder.
6. Rerun audit, start API, verify index initialization and readiness, then exercise the mobile flows against staging.

There is deliberately no destructive automatic repair script. Repairs can change business meaning and need an operator's decision. The new rules prevent application writes from introducing the tested inconsistencies, but they do not automatically fix existing data.

## Compatibility changes

- Unit creation now requires project and positive asking price; project developer/zone inheritance is enforced.
- Unknown update/create fields and direct image/location injection are rejected.
- Invalid numeric queries now return 400; nearby `limit` above 100 returns 400 rather than clamping.
- Parent deletion/project reassignment with dependents now returns 409.
- IDs missing from the database return 404 on updates rather than a null success.
- Password registration minimum is eight characters and maximum 72 UTF-8 bytes; existing shorter passwords can still log in.
- Registration rejects privileged/extra fields and normalizes newly written emails.
- Create still requires an image; JSON or multipart update supports optional image replacement, including image-only updates.

## Rollback

Keep a matching database/upload backup and the previous release artifact. Repository layout reversal alone is not a database rollback. Old clients may send now-invalid contradictory/extra fields, and the old API can reintroduce dangling references if brought back online. Validate rollback on staging and keep writers paused while switching versions. No production database or deployment was modified as part of this repository work.
