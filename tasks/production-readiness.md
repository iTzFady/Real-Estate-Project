# Production readiness work

Preserve the working public trial and its isolated temporary data while strengthening deployment for real operators. The public mode change is awaiting the owner's choice. Production readiness is assessed from evidence; country approval, policies, provider credentials and recovery ownership are separate operator gates.

1. Make Android release verification diagnosable and repeatable. Reproduce the CI failure on a fresh API35 emulator using the already verified hotfix, retain scoped diagnostics on failure, and require startup before publication.
2. Provision permanent Android signing and automate signed APK/AAB delivery on GitHub without requiring paid EAS builds. Keep the existing preview application upgrade path intact and document ownership/backups of signing credentials.
3. Replace persistent JavaScript-readable web credentials with a secure browser-session transport; preserve native SecureStore/bearer support and verify login, guest switching, expiry and logout across sessions.
4. Add encrypted database backup/restore tooling, rehearse restoration against isolated realistic data, and provide owner-controlled scheduled backup/health workflows with no plaintext public artifacts.
5. Reconcile operations and launch documentation with implemented accounts, recovery, tenant boundaries and audit records. Record tested release evidence and the exact remaining owner configuration; do not label unconfigured services or unreviewed business policies as complete.

Verification: regression tests before behavior fixes, isolated database/HTTP and browser tests, release builds with R8 enabled, real APK startup, security review, and provider/deployment probes when configured. Use free existing hosting and GitHub resources; no paid services or credit-card setup.

## Delivery evidence

R1–R5 source work is complete for the connected public guest release. Canonical signed Android Release9 is public with APK/AAB/checksums and original source metadata; signing/architecture checks and actual API35 startup passed. The protected publication-recovery workflow independently verified the unchanged artifacts and passed. iOS simulator compilation passed. Web/API revisions matched after the single-slot API-first workflow passed, and cookie reload/role/logout recovery was verified. The final web regression also recovers from blocked initial scripts before React starts.

Encrypted snapshot/restore and scheduled health/backup tooling are delivered and tested. Actual Atlas backup activation awaits the owner’s read-only credential, runner network policy and off-machine key ownership. Permanent-account activation, email worker hosting, real customer policies/countries and physical-iPhone signing remain owner launch decisions; they are not claimed as configured. See docs/owner-handoff.md for exact steps and links.
