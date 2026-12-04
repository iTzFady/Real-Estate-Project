# Database recovery and hosted health

## What is implemented

`apps/api/scripts/recovery.js` creates a bounded logical database snapshot using one MongoDB snapshot session across collections. Concurrent application writes cannot mix agency/listing states. A snapshot-history timeout or schema/index change fails the backup. Do not run schema migrations concurrently. Replica sets/sharded deployments with MongoDB 5+ are required. This is a small-database tool with a 128 MiB uncompressed archive limit, not continuous point-in-time recovery. A larger database needs a dedicated backup system.

The archive preserves raw BSON documents, collection validation/collation and supported index definitions. Unsupported collection/index options, views and time-series collections fail closed. AES-256-GCM authenticates a compressed archive using a random nonce. Only encrypted output reaches disk; existing output files cannot be overwritten. No customer records, database URI or encryption key are printed.

Restore authenticates and validates the entire archive before any database writes. It accepts only an empty, separately named `<name>_restore_<rehearsal>` database, never the source database. A unique document lock prevents simultaneous restores. The completion marker remains in `_recovery_lock` to reject delayed contenders; future backups exclude this operator marker. A failed restore leaves its partial target and lock for investigation; it never drops existing databases. All documents and counts are restored before TTL indexes are created. Expired records can subsequently disappear normally. Database users/roles, cluster configuration and provider accounts are outside the archive.

Photos are stored separately in Cloudinary or the configured upload volume. This archive contains photo references, **not the photo bytes**. Preserve provider access and establish an independent media recovery process before accepting irreplaceable customer uploads. A database-only restore does not recover a deleted Cloudinary account.

## Owner setup

Create a dedicated Atlas backup user restricted to read access on the explicit application database. Save its URI as `BACKUP_MONGO_URL` in the GitHub **production environment secrets**. Do not reuse the application's write credential or put the URI in repository variables. The Atlas network policy must permit the runner; prefer an owner-controlled runner with a fixed egress IP rather than broadening an existing database allowlist.

Generate a random 32-byte key locally, save it in your password manager, then set its 64-character hexadecimal value as production environment secret `BACKUP_ENCRYPTION_KEY`. Never commit it, put it in a public variable, paste it into an issue, or place it alongside downloaded archives. Losing the key makes backups unrecoverable. Rotation requires retaining older keys until their archives expire.

Set repository variable `ENABLE_DATABASE_BACKUPS=true` only after these secrets and network access are configured. The **Hosted health and encrypted backup** workflow creates a daily archive, authenticates/restores it on a disposable local replica set, and publishes only the encrypted archive as an artifact retained for three days. It also supports manual dispatch. Workflow artifacts in a public repository are downloadable by readers, so encryption and recovery-key separation are mandatory. Download backups to independent owner-controlled storage before expiry; GitHub artifacts alone are not permanent offsite retention. Decide retention from actual customer/privacy requirements.

The disposable rehearsal does not receive the Atlas URI. Application records stay in runner memory/local disposable MongoDB during rehearsal and are not uploaded as logs/artifacts. The runner is discarded after the job. Treat the runner and workflow source as privileged infrastructure. Scheduled jobs can be delayed or disabled by GitHub; inspect the latest successful backup rather than assuming a schedule guarantees recovery freshness.

For health checks, set `ENABLE_HEALTH_CHECKS=true`; `APP_API_URL` and `APP_WEB_URL` are public repository variables. The workflow checks API dependency health and matching web/API revision every thirty minutes. Enable GitHub Actions failure notifications on your account. This is periodic availability checking, not an uptime SLA or full latency/error monitoring.

## Local rehearsal and incident recovery

Supply credentials through a private environment mechanism, not shell history or command-line arguments:

```bash
node apps/api/scripts/recovery.js backup /private/backups/database.enc
node scripts/rehearse-recovery.cjs /private/backups/database.enc
```

The rehearsal needs the API's development dependencies and a runnable/downloadable MongoDB executable. It always restores onto a temporary local replica set; it never uses `BACKUP_MONGO_URL`.

For actual recovery, provision an empty isolated restore database, give the operator temporary scoped write/index permissions, and change `BACKUP_MONGO_URL` to that target. With the correct private encryption key loaded:

```bash
node apps/api/scripts/recovery.js restore /private/backups/database.enc
```

Validate agency membership, listing counts, inquiries, audit records, provider photos and account recovery in isolation. Rotate/revoke restored sessions before reopening access if responding to a compromise. Record recovery duration and data age. Have the operator review cutover, pause writes, update the application's database secret and verify health/business flows. This tool deliberately does not cut over production, overwrite a live database or delete the old one.

## Evidence and limits

The replica-set integration test changes related agency/listing documents atomically between collection reads and confirms the restored snapshot stays consistent. It also verifies long integer/date/binary values, unique indexes, wrong-key/tamper refusal, source/nonempty-target refusal and size bounds. A passing fixture rehearsal is not evidence that your actual Atlas credential, network policy or media recovery is configured; run the protected workflow and record its success before checking those operator gates.

References: [MongoDB snapshot read concern](https://www.mongodb.com/docs/manual/reference/read-concern-snapshot/), [Atlas backup options](https://www.mongodb.com/docs/atlas/backup-restore-cluster/), [GitHub artifact access and retention](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts). Atlas Free's optional managed backup subscription is billed; this setup does not enable it.
