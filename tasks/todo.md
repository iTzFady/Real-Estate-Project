# Marketplace work tracker

- [x] M0: Record marketplace contract, build order, and explicit release gates (`tasks/plan.md`).
- [x] M1: Agency registration/approval/membership with tenant-bound authorization and regression tests. Depends M0. Verify focused API tests.
- [x] M2: Structured listing create/edit/publish/withdraw/close, country/currency validation, images and version conflicts. Depends M1. Verify API tests including concurrency.
- [x] Checkpoint A: Existing catalog/auth tests still pass; drafts and suspended inventory never leak.
- [x] M3: Customer inquiries and private agency lead workflow, assignment/history/follow-up. Depends M2. Verify cross-tenant and stale-write tests.
- [x] M4: Browse/detail/inquiry screens and agency workspace. Depends contracts M1–M3. Verify lint, exports and live browser buyer/staff flows.
- [x] M5: Document API/business rules, country limits, migration and operator launch checklist. Depends M1–M4. Verify docs match code.
- [x] Checkpoint B: Review tenant security, full checks, mobile/web exports, dependency audit. Resolve material findings.
- [ ] M6: Production email recovery/verification and abuse controls, privacy/export/deletion and retention workflows. Depends provider and launch-country decisions. Verify provider sandbox and account-abuse tests.
- [ ] M7: Production environment/signing configuration, backup restore rehearsal, alerts, device QA and country-specific operator sign-off. Depends M5–M6 and real hosting/accounts. Verify deployed smoke tests and operator evidence.

## Verified implementation — 2026-12-02

- Marketplace/API/UI delivered and independently reviewed; 38 isolated database/HTTP marketplace tests.
- Full root check: 111 tests (101 API/account/catalog +10 tooling/session/demo), zero skipped; lint zero warnings.
- Account recovery and verification implemented with durable encrypted outbox, single-use secrets and reset session revocation;5 account regression tests and actual browser form/link flows use a fake provider, not real email.
- Actual browser/database flows pass at320/768/1440: browse filters/page, inquiry, own inbox, agency registration/approval, member add/remove, create/upload/publish/close rental, remove photo and full-history pagination.
- Development-server router resolution fixed; web and Android/iOS JS exports verified; refreshed test-signed standalone ARM64 APK built locally.
- Dependency audit reports zero vulnerabilities. Production hosting/provider delivery, device runtime, privacy workflows and launch-country decisions are not represented as completed.

M6 is partially implemented: account recovery/verification and abuse controls are complete; provider delivery and reviewed privacy/export/erasure/retention workflows remain release gates. M7 requires actual operator resources and sign-off. No deployment or remote publishing occurred.

## Portfolio completion (supersedes real-business launch as immediate target)

- [x] P1: Temporary isolated recruiter sessions, fictional fixtures, bounded abuse/storage and cleanup; prove no real/cross-session data access.
- [x] P2: Recruiter intro, one-click session, buyer/owner/agent role switching and reset, fictional-data guidance; verify real browser flow.
- [x] P3: Netlify+Render deployment automation after successful default-branch CI, Android+unsigned iOS simulator artifacts, optional signed EAS builds.
- [x] P4: Complete setup/inspection guide with exact required accounts/variables/secrets and tested local recruiter flow. Existing real-business operational gates remain optional for a future real launch.

## Portfolio handoff — 2026-12-03

The recruiter-facing implementation and automation are complete locally. `npm run check` passes144 tests (124 API +20 tooling); the committed Chromium workflow test also passes and runs in CI. Browser checks exercise five roles, separate visitor data, scoped approval, lead workflow, reset/end and responsive intro action. A final quota test crossed an actual hourly boundary during verification; its clock is now deterministic and explicitly tests the next-hour renewal without changing rate-limit policy.

The latest source exports web/Android/iOS JavaScript and builds a locally verified test-signed ARM64 APK. The Docker image runs Node22 as nonroot, verifies writable upload storage, honors custom PORT, passes the actual deployment session/photo smoke and preserves a valid session across restart. All five GitHub workflows pass actionlint, and deployment helper tests cover provider failures and independent portfolio/production API selection. Showcase-only disables the account mail worker as well as account mail endpoints.

Remaining owner setup is in docs/deployment.md: push source, configure Atlas/Render/Netlify accounts and GitHub secrets/variables, run first cloud deployment/build, and optionally configure Expo/Apple signing. These are external resources, not unfinished local code. No actual cloud URL, iOS Xcode run, signing run or store submission is claimed. The earlier M6/M7 checklist remains relevant only to a later ordinary real-business launch.


Presentation update: the product uses normal Real Estate branding, `/welcome`, Explore properties, and compact workspace/account controls. Deployment names are `deploy.yml`, `deployment`, `ENABLE_AUTO_DEPLOY`, `APP_API_URL`/`APP_WEB_URL`, hosted EAS profile and Android app APK (`real-estate.apk`). There is no portfolio/recruiter/demo presentation in product screens. Internal guest fixtures remain isolated and documented accurately. The browser regression explicitly checks the absence of those visible labels.

## Production readiness upgrade

- [x] R1: Repeatable native release gate and useful failure evidence. API35 candidate rendered; failure diagnostics distinguish app startup from system launcher ANR.
- [x] R2: Permanent Android signing and GitHub-native production builds. Canonical Release9 APK/AAB verified, API35 startup passed, and protected publication recovery47435983031 published unchanged signed artifacts. Off-machine key ownership remains an owner action.
- [x] R3: Browser session hardening with native compatibility. HTTP/browser regressions and hosted Secure/HttpOnly cookie, reload, role switching and sign-out checks pass.
- [x] R4: Encrypted backup/restore tooling and owner-controlled workflows delivered. Snapshot/BSON/schema/concurrent-restore regressions and disposable rehearsal pass; hosted health workflow passes. Backups remain disabled pending the owner’s dedicated Atlas credential and off-machine recovery-key copy.
- [x] R5: Production runbooks reconciled with verified public release evidence and exact owner setup. Real-customer country/policy/mail-hosting gates remain explicit.

See [production readiness plan](production-readiness.md). Public permanent-account activation is awaiting the owner's choice and email/provider configuration.

Current 2026-12-04 implementation supersedes historical hosting/handoff notes above: Vercel native Git roots, HttpOnly browser sessions, permanent Android identity and encrypted recovery are documented in docs/owner-handoff.md. Real customer account activation remains gated; no historical test count is presented as the current release count.

Release evidence: docs/owner-handoff.md and docs/verification.md. Public Android tag android-production-v9-47429089701; sourcefe01e1f signed startup verified; c176a48 API/web publication matched; API-first workflow47436008567 and publication recovery47435983031 succeeded. Initial publisher failure and its CLI fix are documented. A static pre-React recovery screen handles interrupted first-script downloads; its regression fails before the fix and passes after retry.
