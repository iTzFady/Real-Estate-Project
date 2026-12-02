# Multi-agency marketplace

The marketplace is an additional business module. It does not turn legacy units into listings. Legacy units are project inventory; a marketplace listing is an agency's advertisement of a property. Multiple agencies can advertise in different countries. A listing does not prove ownership or execute a legal transaction.

## Roles and onboarding

A registered customer can browse published inventory and submit inquiries. An agency owner registers an agency, which starts `pending`. A platform administrator reviews the real organization outside the software, then approves it from the workspace. Agency membership does not grant platform administration. An owner adds/removes existing registered agents by exact account email. Platform administrators do not automatically gain access to private agency leads. Each account initially owns at most one agency; an account may be staff in several agencies. Each agency initially operates in one country. International groups should use separate country agencies/accounts in this release; a shared multinational organization model is future work.

In production, agency registration, staff/listing/lead writes, and inquiries require verified email. Sign in, open **Agency workspace → Account security → Send email verification**, then confirm the email link. Platform administration also requires verification. The CLI `npm run admin --workspace @real-estate/api -- user@example.com admin` grants the existing platform role; it does not verify a company or email.

Agency suspension immediately hides its published inventory and blocks writes, including inquiries. Existing authorized staff can still read their historical records. Removing a staff member revokes agency reads/writes on the next request and clears their lead assignments. Do not use removal for transferring agency ownership; owner transfer is not exposed in this release.

## Listing contract

Standalone properties do not require a developer or project. Required fields: agency-local reference, title, description, country, city, address, property type, offer type, asking price, currency, area and area unit. Bedrooms/bathrooms are optional nonnegative integers; omitted means unknown, zero means zero. Property types are apartment, house, land and commercial. This intentionally does not claim every country-specific property category.

Prices are **integer minor currency units**: 12,345 USD means $123.45; 12,345 JPY means ¥12,345. This differs from legacy unit prices, which remain major units. The UI labels minor units and formats using the currency's fraction digits. Prices never implicitly convert currencies. Sale price represents the total advertised asking price; rent requires day/week/month/year billing period. This module does not compute deposits, taxes, finance, service charges, area-based prices or commissions.

Country codes use an explicit ISO 3166-1 alpha-2 allowlist. Currency codes use the runtime's ISO currency list. Currency need not equal the country's domestic currency; the agency must make lawful, accurate offers. Published countries must be explicitly enabled by `MARKETPLACE_COUNTRIES` in production. The country must match the agency country. No automatic inference from GPS, device locale, currency or timezone.

Lifecycle:

- Draft → published: approved agency, enabled country, at least one uploaded photo, explicit authority-to-market attestation.
- Published → withdrawn: remove from buyer discovery while retaining leads and history.
- Withdrawn → draft: review and edit before publishing again.
- Published → closed: sold/rented/unavailable according to offer type; terminal and read-only.

Closing an advertisement does not automatically mark inquiries won or prove a transaction. `marketingAuthorized` is an attestation, not an ownership verification badge. Staff must obtain authority and check availability with the actual owner. Platform approval must follow a documented operator verification process.

All edits/photo changes require the current numeric `version`. Stale writes return409 and must reload; the client must not silently retry changes with a new version. A unique `(agency,reference)` index prevents duplicate references within an agency. Up to10 validated JPEG/PNG/WebP photos,5MiB each. Removing the last published photo requires withdrawal first. Old physical files remain for an operator retention/cleanup job; removal from the gallery is not secure erasure. Upload validation checks MIME/signatures, not malware or image decoding.

## Inquiries and agency workflow

Customer opens a published listing → sends a message → sees it in **My inquiries**. The API derives customer and agency; clients cannot submit another identity. One inquiry per customer/listing is idempotent: initial201, retries200 with the existing record. Repeated messages do not overwrite the original. At most30 new inquiries per customer over the preceding24hours. Retries are allowed within that quota. Agency staff cannot inquire on their own agency's listings.

Agency workspace exposes a private inbox with the customer's name/email, listing reference, assigned staff and version. An assignee must currently belong to the agency. Workflow: new → contacted/lost; contacted → viewing/won/lost; viewing → contacted/won/lost. Won/lost are terminal. Viewing requires a valid ISO UTC timestamp. Follow-up dates and private notes do not send reminders automatically. Agents must use the inbox operationally; notifications/reminders and email lead delivery are not implemented. The browser workflow is the delivery channel in this release.

Customer inquiry responses exclude staff notes, assignment and internal follow-up dates. Full staff activity is stored in a separate paginated collection; the inbox returns the latest5 events, and embedded compatibility history retains20. Existing embedded history migrates in the same transaction on first edit without losing previous entries. A lead remains editable beyond200 events. Activity notes are private tenant data and require the chosen retention/privacy procedure. Tenant endpoints check current membership on every request. Server queries bind both record ID and agency ID; knowing another record's ID does not grant access. Transactions touch the agency document to serialize membership removal/suspension against writes, and touch listings to serialize inquiries against withdrawal/closure. This favors correctness over write throughput inside a busy single agency; load-test expected agency traffic before scaling.

An immutable-by-application audit collection records actor, agency, action, resource, version, status and time for committed mutations. It intentionally excludes customer messages, addresses, emails and secrets. Database administrators can still change records: use database access controls and protected backups for operational audit integrity.

## API index

Base `/api/marketplace`, bearer authentication required, including buyer discovery. JSON input is allowlisted. Lists return `{data,meta:{page,limit,total,pages}}` (default20,max50). Agency/member indexes return `{data}`. Errors use HTTP400 malformed input,401 authentication,403 membership/approval/verification,404 scoped record absent,409 state/version/reference conflict,429 inquiry quota. Auth responses retain legacy `error/code` fields and add `message/requestId`.

| Method | Path | Access / result |
|---|---|---|
| GET | /agencies | Current memberships `{agency,role}` |
| GET | /agencies?review=pending | Platform admin pending review, max100 |
| POST | /agencies | `{name,country}` →201 pending agency |
| PATCH | /agencies/:agencyId | Platform admin `{status:"active" or "suspended"}` |
| GET | /agencies/:agencyId/members | Owner; member user name/email and role |
| PUT | /agencies/:agencyId/members | Owner `{email,role:"agent"}` |
| DELETE | /agencies/:agencyId/members/:userId | Owner;204; owner cannot be removed |
| GET/POST | /agencies/:agencyId/listings | Member; list all statuses / create draft |
| GET/PATCH | /agencies/:agencyId/listings/:listingId | Member; detail / `{version,...changedFields}` |
| POST | /agencies/:agencyId/listings/:listingId/images | Member; multipart image + version →updated listing |
| DELETE | /agencies/:agencyId/listings/:listingId/images/:index | Member; JSON `{version}`, zero-based index →updated listing |
| GET | /listings | Published approved listings; country/city/offerType/currency/q filters |
| GET | /listings/:listingId | Published detail with public agency name/country |
| POST | /listings/:listingId/inquiries | Customer `{message}` →201/200 |
| GET | /inquiries | Current customer's inquiries |
| GET | /agencies/:agencyId/inquiries | Staff inbox; recent5 history entries per lead |
| GET | /agencies/:agencyId/inquiries/:inquiryId/history | Member; complete activity history with pagination |
| PATCH | /agencies/:agencyId/inquiries/:inquiryId | Member `{version,status?,assignee?,note?,viewingAt?,followUpAt?}` |

Listing POST uses the fields described above; PATCH additionally permits `status` and boolean `marketingAuthorized`. Listing `agency`, images, version increment and timestamps are server controlled. Staff notes max2000characters; original inquiry message max2000. Agency metadata and list membership never include password hashes.

## Account email and recovery

Provider: Resend HTTPS REST; no SDK dependency. Set `RESEND_API_KEY`, verified `EMAIL_FROM`, and `ACCOUNT_WEB_URL` to the exact deployed HTTPS SPA origin also present in `CLIENT_URL`. Production refuses startup without these and explicit launch countries. Local email endpoints return503 when unconfigured. No fake delivery success is returned as an actual sent-email guarantee.

- POST `/api/users/forgot-password` `{email}` →202 identical eligible/unknown account response.
- POST `/api/users/reset-password` `{token,password}` →200. Password8+characters/max72UTF8bytes. Resets revoke all previous sessions; sign in again.
- POST `/api/users/request-verification` authenticated →202.
- POST `/api/users/verify-email` `{token}` →200, single-use.

Requests share the IP auth limiter; an account/purpose can enqueue once per minute. Tokens are random256-bit secrets, valid30minutes, purpose-bound, hashed in redemption storage. Email outbox secrets are AES-GCM encrypted using a domain-separated key derived from JWT_SECRET; rotate that secret with a plan to discard/reissue pending mail. Reset links use `/account#action=reset&token=...` fragments so web request logs do not receive the bearer secret. Link opening shows a confirmation form and does not redeem on GET (email scanners cannot consume it).

The durable outbox and redemption token commit together. The API process checks jobs every5seconds, leases each job, sends with a stable provider idempotency key, retries up to5times with backoff and a10second HTTP timeout. Delivery failure emits structured events without recipient, body, bearer secret or provider credentials. Watch failed/pending mail in operations; enqueue202 means queued, not delivered. Expired jobs/tokens have TTL indexes; redemption explicitly checks expiry without waiting for TTL cleanup. Delivery is tested with a fake provider locally; real sender-domain delivery and client links remain an operator launch check.

## Migration and rollout

1. Back up MongoDB and uploads and rehearse restore. Deploy API against a replica set; startup awaits model indexes.
2. Set the account email environment and explicit initial countries. Deploy SPA with index fallback for `/account`, `/marketplace`, `/workspace` and `/listings/*`.
3. Existing users keep accounts and roles. Existing JWTs remain valid until normal expiry unless password reset increments tokenVersion. They must verify email before production marketplace writes.
4. Register separate real agency owners. Verify organizations/licensing/authority externally, then approve. Add staff deliberately; do not convert all old admins to owners.
5. Manually create/import reviewed listings with agency, country, currency minor units, real availability and authority. **Do not bulk copy legacy prices into marketplace minor-unit fields.** No automatic legacy data migration occurs.
6. Exercise a real buyer inquiry and staff response. Confirm staff removal/suspension, monitoring, backup recovery and device flows before enabling customer acquisition.

## Evidence and remaining launch gates

See `tasks/todo.md` for work status and `docs/launch-checklist.md` for operational gates. Multi-country storage does not establish legal permission to operate everywhere. The initial interface is English and authenticated; public indexed SEO pages, localization/RTL, automatic notifications, agency subscription billing, contract execution and payment settlement are outside this release. Configure and test a suitable customer-support process before launch.

Design references: [OWASP tenant isolation](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html), [OWASP recovery](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html), [Mongoose transactions](https://mongoosejs.com/docs/8.x/docs/transactions.html), [Resend send-email contract](https://resend.com/docs/api-reference/emails/send-email).
