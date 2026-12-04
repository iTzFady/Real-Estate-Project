# Owner setup and release status

This page separates implemented application controls from the owner decisions needed to operate permanent customer accounts. The public installation remains a complete connected guest experience with isolated expiring workspaces and normal Real Estate branding.

## Configured infrastructure

- Atlas database, Cloudinary photo storage and Vercel API/web projects are already connected. Keep provider accounts on their selected free plans; all free services have limits and need occasional owner attention.
- GitHub `master` requires application checks from GitHub Actions. Force push and deletion are blocked. The Android pipeline also verifies the candidate on an emulator before release.
- Vercel web root is `apps/mobile`; API root is the repository root. Both use Node22. Git deployment needs no GitHub `VERCEL_TOKEN`; a protected branch-bound web hook is configured for API-first publication on the single build slot. See [deployment](vercel-git-deploy.md).
- Permanent Android signing secrets and a pinned public certificate are configured in the protected GitHub `production` environment. The canonical package is `com.faaady.realestateapp`, separate from the older test-signed `.preview` package.
- The database-backup encryption secret is provisioned in the same protected environment. Backups are deliberately disabled until a dedicated read-only database credential is supplied and recovery ownership is secured.

## Actions still needed from you

1. Copy `~/.local/share/real-estate/android-signing/release-signing.backup.enc` to private off-machine storage. Save `~/.local/share/real-estate/android-signing/recovery-key` separately in your password manager. Do not upload either to a public release.
2. Save `~/.local/share/real-estate/database-backup/backup-key` in your password manager. Losing it makes encrypted database backups unrecoverable.
3. Create a dedicated Atlas read-only backup user for the application database. Save its explicit-database URI as GitHub **production environment secret** `BACKUP_MONGO_URL`. Configure appropriate runner network access; do not weaken the current Atlas policy blindly. Then enable repository variable `ENABLE_DATABASE_BACKUPS=true`, manually run **Hosted health and encrypted backup**, and confirm the isolated restore rehearsal passes. Download encrypted archives to independent private storage before their three-day artifact retention expires. See [recovery](recovery.md), including the separate media-backup requirement.
4. Enable GitHub Actions failure notifications and check provider account/security notices. Scheduled checks are useful evidence, not an uptime guarantee.

No additional provider payment or card is configured by this work. Physical-iPhone distribution is a separate Apple signing requirement; the unsigned iOS simulator workflow remains available without claiming App Store/TestFlight publication.

## Before enabling permanent customer accounts

Choose supported countries, legal operator and support contact; approve agency-verification, listing/marketing authority, privacy/retention and complaint handling procedures. The application enforces tenant permissions and listing rules but does not itself validate local business licences, execute property contracts or certify legal compliance.

Configure a verified sender and transactional email provider, then run delivery/reset/verification checks. The standalone API already supports a durable outbox and mail worker. The current Vercel adapter deliberately enforces guest-only mode until a bounded serverless mail delivery/retry path is supported. Changing a frontend flag cannot safely activate account operation there. Select the public account mode deliberately after this deployment decision.

Define backup/media retention and rehearse a provider-level recovery/cutover. Establish reviewed customer export/erasure and incident/support procedures. Country-specific launch sign-off, real-user traffic capacity and physical iOS distribution remain separate gates in [the launch checklist](launch-checklist.md).

## Release evidence

The production-readiness branch passes 149 API tests, including real replica-set snapshot/restore and all initialized application indexes, plus tooling/lint checks. Browser tests cover isolated guest workflows, missing-route/crash recovery, reduced motion and cookie persistence/logout. Permanent Android signing source passed native runtime CI before merge. Deployed web/API revisions and the first permanently signed public APK are recorded only after their actual deployment/runtime verification; source tests alone do not claim these outcomes.
