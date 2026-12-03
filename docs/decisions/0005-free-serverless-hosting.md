# ADR 0005: Free serverless hosting

Status: accepted, supersedes ADR0004's Render/Netlify delivery choice for the default deployment.

## Context

The owner needs a publicly accessible application on free accounts, without entering a payment card or managing a continuously running server's spending balance. Existing business flows and mobile builds must remain working. No free host promises unlimited capacity or permanent availability.

## Decision

Use two personal Vercel Hobby projects: an explicit Node function wrapping the existing Express API and a prepared Expo static web export. Keep Atlas Free and move uploads from persistent local disk to Cloudinary Free. Retain local/Docker startup and optional older provider helpers. The default workflow exclusively deploys Vercel after verified push CI, stamps the API revision, tests guest/photo access, then publishes the matching static web.

The hosted function is restricted to guest-only mode. It caches an initialization promise, uses a small MongoDB pool, retries failed initialization and starts no background worker. Ordinary account mail is not silently assumed to work in this runtime. Local/container account-based deployments retain their mail worker.

A server-generated image ID is durably reserved before uploading. Guest reservations serialize with session expiration through the session document and consume an attempt budget. Cleanup waits for in-flight leases, keeps failed deletion records and retains an expired session until file deletion succeeds. On-demand and authenticated daily cleanup replace timers; work is bounded to three sessions per invocation. Session capacity and per-session upload/write budgets remain enforced.

## Consequences

No provider accounts or paid resources are created automatically. The operator supplies Vercel, Atlas and Cloudinary accounts and secrets. Public provider subdomains avoid domain purchase. Atlas needs an ingress policy compatible with Vercel's dynamic outbound addresses; the free setup generally permits all source IPs while requiring a unique least-privileged database credential and TLS. Vercel's overwritten forwarded-IP header is trusted only in its runtime. Secrets stay server-side.

Free usage limits, Hobby's noncommercial restrictions, cold startup and provider policy changes remain. Atlas can pause after prolonged inactivity; maintenance failures need attention. Daily cleanup is application retention work, not an uptime guarantee. Provider deployment and actual Cloudinary writes must be checked by the first configured workflow. Existing local image files do not migrate themselves; start the hosted guest deployment with a separate database.

Sources and full account/rollback instructions are in [deployment](../deployment.md).
