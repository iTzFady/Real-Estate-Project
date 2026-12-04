# Documentation

Start with the [user guide](user-guide.md) and [one-time deployment/build setup](deployment.md). Local installation is in the [root README](../README.md). Earlier business launch gates apply to an actual brokerage deployment, not to fictional showcase-only mode.

| Guide                                                          | Covers                                                                                       |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [Owner handoff](owner-handoff.md) | Configured infrastructure, private key ownership and remaining owner actions |
| [Vercel Git deployment](vercel-git-deploy.md) | Token-free automatic deployment, separate project roots and publication gates |
| [Android production](android-production.md) | Permanent signing, protected release builds, APK/AAB verification and key recovery |
| [Database recovery](recovery.md) | Encrypted snapshots, isolated restore rehearsal, limits, health and owner setup |
| [Deployment setup](deployment.md) | Exact hosting accounts/secrets, automatic web/API deployment, Android/iOS builds |
| [User guide](user-guide.md) | Guest access and workspace workflows |
| [ADR 0005](decisions/0005-free-serverless-hosting.md) | Default free Vercel/Atlas/Cloudinary hosting and serverless lifecycle |
| [ADR 0004](decisions/0004-guest-workspaces-and-hosted-delivery.md) | Isolated guest access and verified-revision delivery |
| [Marketplace](marketplace.md) | Agency isolation, country/currency data, listing lifecycle, inquiries and email recovery |
| [Launch checklist](launch-checklist.md) | Operator evidence required before real customer launch |
| [Delivery plan](../tasks/plan.md) | Marketplace contract, sequence and work status |
| [Release setup](release.md)                                    | Offline/live APK previews, optional public downloads, signing, HTTPS deployment and rollout  |
| [Tester guide](tester-guide.md)                                | Installing and evaluating an Android preview                                                 |
| [Performance](performance.md)                                  | Benchmark results, compact API reads, rendering and request improvements                     |
| [Design](design.md)                                            | Visual system, motion and responsive layouts                                                 |
| [Business rules](business-rules.md)                            | Real estate concepts, current workflow, enforced invariants, product decisions still needed  |
| [API reference](api.md)                                        | Exact routes, permissions, input fields, responses, errors, examples                         |
| [Architecture](architecture.md)                                | Workspace boundaries, data relationships, authentication, transactions, frontend integration |
| [Operations](operations.md)                                    | Local setup, environment, admin provisioning, tests, hosting and troubleshooting             |
| [Migration](migration.md)                                      | Moving from the original directories, uploads and legacy database auditing                   |
| [Verification](verification.md)                                | Reproduced bugs, checks performed and remaining risks                                        |
| [Implementation scope](implementation-plan.md)                 | Acceptance criteria and work boundaries                                                      |
| [ADR 0001](decisions/0001-workspaces-and-catalog-integrity.md) | Why npm workspaces and transaction-based relationships                                       |
| [ADR 0003](decisions/0003-agency-marketplace-and-account-recovery.md) | Agency ownership, private leads, country gates and durable account recovery |
| [Glossary](../GLOSSARY.md)                                     | Canonical domain terms                                                                       |

Code is JavaScript in both apps. Mobile lint checks all source directories with zero allowed warnings; API lint is a JavaScript syntax check, not a full style/type analysis. Tests use `node:test`, Supertest and a real temporary MongoDB replica set. See verification for the exact limits of these checks.
