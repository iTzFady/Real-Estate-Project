# Multi-agency marketplace delivery plan

## Objective and assumptions
Deliver a marketplace where several agencies advertise sale/rental properties across countries, customers send inquiries, and authorized agency staff manage their own listings and leads. Preserve the existing project catalog as a legacy catalog; do not silently assign its records to agencies or expose it as verified inventory. This plan supersedes the single-catalog business assumption in docs/implementation-plan.md.

First release assumes transactions, payments, contracts, and commission settlement happen outside this app. No automatic currency conversion or cross-currency price ordering. Country codes and currency codes are explicit on every listing. Initial interface remains English pending country/language selection. Country support is a technical data capability, not certification for every jurisdiction.

## Capability map and build order
1. Agency access: agency registration, pending approval, platform approval, owner-managed staff membership; server-side tenant authorization.
2. Listings (depends on 1): standalone sale/rent listings, structured fields, draft/published/withdrawn/closed lifecycle, explicit currency and rent period, optimistic concurrency, agency reference uniqueness.
3. Inquiries (depends on 2): signed-in customer inquiry, deduplication, agency-scoped inbox, own-inquiry access, assignment to current staff, follow-up/viewing/outcome notes.
4. Marketplace UI (depends on contracts 1–3): country-filtered browse/detail/inquiry and agency workspace with editing and lead management. Preserve existing catalog/demo.
5. Launch gates (depends on all): tenant abuse tests, builds, migration instructions, deployment rehearsal, backup restore, legal policies, monitoring and device checks.

## Implementation contract
Base `/api/marketplace`; all routes require existing bearer authentication. JSON bodies reject unknown fields; errors use `{message,requestId}`. IDs are Mongo hex strings. Paginated lists return `{data,meta:{page,limit,total,pages}}`, default20/max50.

- GET `/agencies`: memberships for current user as `{data:[{agency,role}]}`; platform admins also GET `/agencies?review=pending`.
- POST `/agencies` `{name,country}` ->201 pending agency and owner membership atomically. Max one owned agency per user initially (409 repeat). Country ISO3166 alpha2.
- PATCH `/agencies/:id` platform admin only `{status:"active"|"suspended"}`. Pending agencies cannot publish. Suspended agencies cannot mutate listings/leads; public listings hidden.
- GET `/agencies/:id/members`: owner only, `{data:[{user:{_id,name,email},role}]}`.
- PUT `/agencies/:id/members/:userId` owner only `{role:"agent"}` adds existing registered user; DELETE same removes agent only, never owner. GET search by exact email `/agencies/:id/members?email=...` is NOT a user directory; adding uses PUT body `{email,role:"agent"}` at `/agencies/:id/members` instead. Removal does not disclose other agencies.
- POST `/agencies/:id/listings`: member only, creates draft. Fields: `reference,title,description,country,city,address,propertyType,offerType,price,currency,area,areaUnit,bedrooms,bathrooms,rentPeriod`. Required all except bedrooms/bathrooms/rentPeriod; rentPeriod required for rent, forbidden for sale. propertyType apartment/house/land/commercial; areaUnit sqm/sqft; offerType sale/rent; currency recognized ISO4217; price positive safe integer in minor units. Country must match agency country for initial release. Photos added through multipart POST `/agencies/:id/listings/:listingId/images`, image field, max10 images, existing upload validation, version in body; DELETE image through PATCH listing `images` is not supported in initial increment.
- GET `/listings`: published active-agency listings, filters country,city,offerType,currency,q; GET `/listings/:id`: same visibility, with agency name.
- GET `/agencies/:id/listings`: members only, includes all statuses.
- PATCH `/agencies/:id/listings/:listingId`: member, editable fields plus `status,version`. Version required, increments atomically, stale409; tenant move impossible. Allowed transitions draft->published, published->withdrawn/closed, withdrawn->draft; closed terminal. Publishing attests `marketingAuthorized:true` (stored private) and requires at least one uploaded image. Draft cannot be closed; sold/rented meaning follows offerType. Never silently publish legacy data.
- POST `/listings/:id/inquiries` `{message}` ->201, signed-in buyer only, published active-agency listing; unique customer+listing returns existing200 on retry. Agency members cannot inquire on their agency listing. No client-supplied agency/contact identity.
- GET `/inquiries`: customer's own inquiries; GET `/agencies/:id/inquiries`: members only.
- PATCH `/agencies/:id/inquiries/:inquiryId` `{version,status?,assignee?,note?,viewingAt?,followUpAt?}`: assignee must be current agency member; status new/contacted/viewing/won/lost; new->contacted/lost, contacted->viewing/won/lost, viewing->contacted/won/lost; won/lost terminal. Viewing requires ISO timestamp; history records actor/time/status/note. No legal sale or funds represented by won. Version stale409. Private contacts visible only to authorized agency and inquiry owner; list payloads bounded.

## Quality bar
Tenant queries always include agency scope. Unauthorized object access returns404, membership failures403. No permissions from client role or JWT claims; agency approvals do not grant platform-admin. Agency status/membership revocation checked on each operation, transactions serialize concurrent membership removal, suspension and publication. No production data mutation or deployment during local implementation.

Tests: `npm run check`; focused: `node --test apps/api/test/marketplace.test.js`. Build: `npm run build:web`; `npm run build:mobile`. Existing CommonJS Express/Mongoose and React Native style; no new runtime dependency needed. Local isolated replica-set HTTP tests prove cross-agency denial, hidden drafts, suspension, validation, stale edits, lead confidentiality and authorization.

## Release risks and external gates
Launch countries/languages, legal entity, agency licensing/verification evidence, privacy/retention policy, hosting region, real email/password recovery provider, credentials/signing, backup restore and alert destinations require actual operator configuration. Keep these unchecked until evidence exists. Do not describe local passing tests as a production deployment. Native preview artifact must be rebuilt after marketplace changes before sharing as current.

## Final implementation additions

DELETE `/agencies/:id/listings/:listingId/images/:index` accepts JSON `{version}`, returns the updated listing and preserves physical files for operator retention. Removing the last published image requires withdrawal. Private GET `/agencies/:id/listings/:listingId` supports the editor. GET `/agencies/:id/inquiries/:inquiryId/history` provides full paginated private activity; inbox carries recent5 only, embedded history20. History is migrated lazily without loss.

Metadata-only audit events commit atomically with mutations. Production mutations require verified email, publishing/buyer visibility/inquiries honor explicit country enablement, and account recovery/verification use the documented encrypted durable outbox. See docs/marketplace.md and ADR0003 for exact behavior. Remaining operational/privacy gates stay open in tasks/todo.md.

## Portfolio completion scope — user clarification

This is a recruiter-facing portfolio, not a real brokerage launch. Finish a fully interactive fictional showcase and automation; country-law/provider setup is not a prerequisite for fictional demo use. Preserve real mode and its existing gates.

### Showcase API/UI contract

- Backend flags `SHOWCASE_ENABLED=true` enables public temporary sessions; `SHOWCASE_ONLY=true` disables real registration/login/email endpoints and accepts only showcase bearer identities. Production showcase-only does not require Resend but still requires HTTPS CLIENT_URL, absolute UPLOAD_DIR, strong JWT, replica Mongo and explicit sample countries EG,DE.
- POST `/api/showcase/sessions` no body ->201 `{token,expiresAt,roles:[{id,label}]}`; GET `/api/showcase/session` authenticated -> `{expiresAt,roles,currentRoleId}`; POST `/api/showcase/role` authenticated `{userId}` ->200 same payload with fresh token. Only users in caller's own session. DELETE `/api/showcase/session` ends caller's whole session204. Fresh session lives2hours, at most50 active server-wide and10 starts/IP/hour. Expiry/revocation checked at auth, cleanup removes expired fixtures/uploads.
- Five seeded identities: buyer, Egypt agency owner, Germany agency owner, Egypt agent and agency reviewer. The reviewer has a server-assigned showcaseReviewer flag and can approve/suspend only agencies in the same temporary session; global role remains user. No platform-admin credentials ever issued. Synthetic users verified and role=user, random unknowable passwords. Two approved sample agencies,6 published sale/rental listings with photos and one example buyer inquiry. Price minor units and sample EG/DE currencies. Caller cannot choose fixture IDs, agency roles, approval or expiry.
- Every agency carries `showcaseSession` nullable; public listing joins and all private agency access match current user's scope (null for real users). Membership additions cannot cross session scope. Showcase users cannot access legacy catalog/account mail APIs or real data. Real users cannot view/touch showcase agencies/listings. No global role override. Sample sessions cannot publish outside seeded countries. Gallery uploads are scoped to `uploads/showcase/<sessionId>/`, max1MiB/photo,20 uploaded images/session and10 newly created listings/session. Cleanup removes only expired-session data/paths.
- Frontend `EXPO_PUBLIC_SHOWCASE_MODE=true` (distinct from offline read-only DEMO_MODE): `/showcase` recruiter intro, Start interactive demo calls session POST then saves token/routes marketplace. Signed-in marketplace screen banner displays fictional/private/2hour notice, role choices using GET and POST above, and reset/end flow. Reset revokes whole session then starts new one. Expired sessions route back to intro. Show entry from login. Do not make demo platformadmin or hardcode passwords. Existing offline demo stays independent and never calls network.

### Deploy/build architecture

Netlify hosts Expo web SPA (route fallback/asset headers). Render Docker service hosts persistent API uploads; MongoDB Atlas replica set external. Explicit GitHub deployment workflow runs only verified default-branch revisions, deploys matching SHA to Render, waits healthy, then builds/deploys Netlify with public API URL and SHOWCASE_MODE. No PR secrets/deploys. Disable overlapping Render native auto deploy when GitHub orchestrates. Credentials absent -> clear skipped/manual setup, no fake deployed URL.

Android native preview workflow stays automatic; use connected showcase when PREVIEW_API_URL set, offline catalog fallback otherwise. Add GitHub macOS unsigned iOS simulator build artifact and optional signed EAS iOS/Android builds. Unsigned simulator app is not installable on iPhone; real iPhone distribution needs Apple Developer signing/TestFlight. Document all one-time accounts/secrets and optional paid resources at the end. Never claim cloud workflows ran without credentials/remote execution.

### Portfolio task order

P1 scoped sessions+fixtures and isolated regression tests -> P2 recruiter UI -> P3 default-branch deployments and Android/iOS workflows -> P4 real local browser demo flows, full checks/exports, setup guide. Independent API, UI and pipeline work may run in parallel against this contract.


## Presentation correction — 2026-12-03

The application is presented as Real Estate, with a property-focused `/welcome` entry and Explore properties action. Public screens, records and build names do not use portfolio/recruiter/demo branding. Compact guest workspace controls replace the large role/demo banner. Technical data-isolation flags and API namespaces remain internal; setup documentation accurately explains preloaded guest records and optional account-based production operation. This supersedes earlier marketing/entry-copy instructions in this plan without weakening isolation, expiry, quotas or permissions.
