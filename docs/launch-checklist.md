# Marketplace launch checklist

This is an evidence checklist, not a claim that the application has been deployed. Local automated checks cannot substitute for real organizational, country or hosting configuration.

## Product sign-off

- [ ] Name initial countries, legal operator, support contact and interface languages. English is currently implemented; no RTL or translated UI claim.
- [ ] Approve the agency/customer terms, listing requirements, privacy notice, contact sharing and retention policy for each launch country with qualified local advice.
- [ ] Establish agency identity/licensing/marketing-authority checks and record evidence before platform approval. Email verification alone does not verify a business.
- [ ] Establish listing accuracy/availability review, complaint reporting, takedown and dispute procedures. Closed ads and won leads do not execute contracts.
- [ ] Choose whether login-required discovery meets acquisition needs. Public SEO acquisition pages are not implemented.
- [ ] Confirm one-country-per-agency and one-owned-agency-per-account constraints are acceptable for initial operators.

## Implemented release controls

Agency isolation, transactional listing/inquiry changes, role revocation, audit history, account recovery and abuse limits have isolated regression coverage. Browser sessions use HttpOnly cookies with Origin checks through the web proxy. Native clients retain SecureStore. Android release builds verify signatures/application identity and must render successfully on an emulator before publication. Encrypted snapshot/restore tooling and opt-in health/backup workflows are implemented; see [recovery](recovery.md). These controls do not substitute for owner provisioning or provider-level recovery evidence.

The public configuration currently provides isolated guest workspaces. The Vercel adapter deliberately requires this mode until serverless account-mail delivery/retry is supported. Ordinary account operation is supported by the standalone server with its durable mail worker. Do not enable permanent public accounts by changing only a client flag.

## Technical deployment

- [ ] Provision MongoDB replica set, HTTPS API domain, SPA hosting with route fallback and persistent upload storage.
- [ ] Set strong JWT_SECRET, restricted CLIENT_URL/TRUST_PROXY, MARKETPLACE_COUNTRIES, actual email provider key/verified sender and ACCOUNT_WEB_URL.
- [ ] Run `npm ci`, `npm run check`, `npm run build:web`, `npm run build:mobile`, `npm audit --audit-level=high` in the release environment.
- [ ] Rehearse restore of both database and upload volume; record recovery time and backup destination/access/retention.
- [ ] Configure alerts for health failures, error/latency rates, disk/DB capacity, failed/pending account mail and unexpected agency approval/membership changes.
- [ ] Test email deliverability, password reset/revocation, verification link, real buyer inquiry, agency access removal/suspension and safe deploy rollback.
- [ ] Approve retention cleanup for orphaned/superseded photos and expired/failed mail. Gallery removal retains the physical file.
- [ ] Load-test representative data and busiest-agency write traffic; substring searches and per-agency transaction serialization have scaling limits.
- [ ] Configure signed release credentials, build current APK/AAB, verify on physical Android devices and iOS if releasing there. Permanent signing and a connected production APK/AAB workflow are implemented; record the exact published revision, signature and device results. iOS simulator builds do not prove physical-iPhone signing/distribution.

## Privacy/support operations

- [ ] Publish an operational channel for access/export/correction/erasure requests; verify requester identity and assess lawful retention with local advice.
- [ ] Establish and rehearse a reviewed data export/redaction/erasure procedure across users, inquiries, activities, uploads, outbox, audits and backups. Automated self-service erasure/export is not implemented.
- [ ] Ensure customer messages and staff notes are accessed only by staff who need them; prohibit sensitive identity documents in free-text fields/photos.
- [ ] Establish breach response, agency offboarding and owner-account recovery/transfer procedure (owner transfer is not a self-service operation).
- [ ] Staff check the inbox on a defined schedule and record follow-ups; the app does not send new-lead alerts or calendar reminders.

Until unchecked release-critical gates have evidence, describe the build as a tested release candidate for a controlled pilot, not a completed global production deployment.
