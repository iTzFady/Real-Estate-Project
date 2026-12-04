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

The public [web app](https://real-estate-teal-eight.vercel.app) and [API health](https://real-estate-api-xi.vercel.app/health) served matching source `c176a4821f1c4b2d6fad96c10c34739b4ccedcbc` after [API-first publication](https://github.com/iTzFady/Real-Estate-Project/actions/runs/47436008567) passed. The regression suite has 149 API tests plus tooling/lint/export/audit gates and eight browser scenarios, including interrupted initial-script recovery. Hosted cookie/reload/role/logout checks passed on the app release; JavaScript download failure now has a static retry screen before React starts.

[Android Release9](https://github.com/iTzFady/Real-Estate-Project/releases/tag/android-production-v9-47429089701) is public with the permanently signed APK, AAB, checksums and source metadata. Its original source is `fe01e1f5a298ff7153423d8722f1bbe971d5b5a3`. Signing, all four architectures and API35 startup passed in the original build; [protected recovery47435983031](https://github.com/iTzFady/Real-Estate-Project/actions/runs/47435983031) independently reverified and published the unchanged artifacts after a CLI compatibility fix. Anonymous APK download returned HTTP200. The canonical app installs alongside the older test-signed preview; open the newly installed app.

APK SHA256: `97487c35ed3c970bda80e27a087c7f27b0ed3ae2383ebfdcfb6d9d0cfda6940d`. [The iOS simulator build](https://github.com/iTzFady/Real-Estate-Project/actions/runs/47429061040) compiled successfully; physical-iPhone signing is a separate owner gate. [Hosted health47430890295](https://github.com/iTzFady/Real-Estate-Project/actions/runs/47430890295) passed; backup activation remains dependent on the credential and recovery ownership steps above.
