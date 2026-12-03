# ADR 0004: Guest workspaces and verified-revision delivery

Hosting amendment: [ADR 0005](0005-free-serverless-hosting.md) supersedes the Render/Netlify delivery choice below. Guest isolation decisions remain in force.

## Status

Accepted. Hosting and signing require the maintainer's accounts.

## Date

2026-12-02

## Context

Guest access should let users explore property and agency workflows before creating an account. Requiring registration, shared passwords, empty inventory or real brokerage configuration would make inspection difficult. A shared public administrator account would also let visitors overwrite one another's work or alter real data.

## Decision

Provide opt-in connected showcase sessions alongside the existing real app and offline catalog preview. Each session provisions five synthetic verified users, two approved agencies, six published listings and an example inquiry in a transaction. A two-hour server-side record controls access and cleanup. Role changes mint a token for another identity in the same session; no global administrator role is granted. The reviewer capability is a server-assigned flag combined with session scope, and cannot authorize real-agency review.

Bind every agency/private access and public inventory join to the user's nullable showcaseSession. Real users use null scope and cannot see demo data; demo users cannot access legacy catalogs or account email actions. End/expiry revokes all role identities, and the cleanup worker removes only that session's records and files. Mutation/listing/photo/session quotas bound the public feature's database and storage costs. Demo data stays in EG/DE regardless of broader real-app country configuration.

Showcase-only production deployments disable real signup/login/recovery and do not require an email provider. This exception is explicit and requires both showcase flags, HTTPS origins, strong signing secret, replica-set MongoDB and configured sample countries. The ordinary app keeps its existing production email/verification requirements.

Deploy the web SPA on Netlify and the Docker API with a persistent upload disk on Render, using Atlas for MongoDB. A successful default-branch push CI triggers a same-repository, exact-SHA deployment. Render's independent Git auto deploy is disabled; after the API reports the matching revision, the workflow starts a temporary session, exercises a versioned photo write and cleans it up before publishing the matching web archive. Secrets are provided only to deployment steps, never to PR code. Manual rollback uses paired provider deployment history without deleting data.

GitHub builds a standalone Android APK and an unsigned ARM64 iOS simulator app. Signed AAB/IPA EAS builds are optional and select portfolio/production API origins independently. Simulator builds do not pretend to be iPhone-installable artifacts; TestFlight requires Apple signing/account setup.

## Alternatives considered

A shared buyer/admin login would be simple but expose global privileges and let visitors change one another's state. A frontend-only fake CRUD adapter would make backend behavior impossible to inspect. A separate full backend per visitor would add provisioning cost and delay. Reusing hosted-provider auto deploy independently could publish mismatched revisions before quality checks.

## Consequences

Guests can explore real API/database behavior without credentials and reset their own fictional workspace. Public session creation is rate-limited and capacity-bound; it is not intended for unbounded production traffic. Persistent file storage adds a paid hosting dependency and brief disk-backed deploy interruptions. Actual cloud/Xcode/signing execution remains a setup verification step; local unit/browser/container checks are evidence for the code, not a fabricated deployed service.

See [setup](../deployment.md), [recruiter walkthrough](../user-guide.md) and [work tracker](../../tasks/todo.md).
