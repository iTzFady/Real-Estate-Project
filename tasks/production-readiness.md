# Production readiness work

Preserve the working public trial and its isolated temporary data while strengthening deployment for real operators. The public mode change is awaiting the owner's choice. Production readiness is assessed from evidence; country approval, policies, provider credentials and recovery ownership are separate operator gates.

1. Make Android release verification diagnosable and repeatable. Reproduce the CI failure on a fresh API35 emulator using the already verified hotfix, retain scoped diagnostics on failure, and require startup before publication.
2. Provision permanent Android signing and automate signed APK/AAB delivery on GitHub without requiring paid EAS builds. Keep the existing preview application upgrade path intact and document ownership/backups of signing credentials.
3. Replace persistent JavaScript-readable web credentials with a secure browser-session transport; preserve native SecureStore/bearer support and verify login, guest switching, expiry and logout across sessions.
4. Add encrypted database backup/restore tooling, rehearse restoration against isolated realistic data, and provide owner-controlled scheduled backup/health workflows with no plaintext public artifacts.
5. Reconcile operations and launch documentation with implemented accounts, recovery, tenant boundaries and audit records. Record tested release evidence and the exact remaining owner configuration; do not label unconfigured services or unreviewed business policies as complete.

Verification: regression tests before behavior fixes, isolated database/HTTP and browser tests, release builds with R8 enabled, real APK startup, security review, and provider/deployment probes when configured. Use free existing hosting and GitHub resources; no paid services or credit-card setup.
