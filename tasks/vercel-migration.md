# Free hosting migration

The application keeps its Real Estate presentation and working buyer/agency flows. Hosting uses two Vercel Hobby projects (API and web), Atlas Free and Cloudinary Free. No paid resources or account changes are created by this change.

Acceptance:
- Cache database initialization per serverless instance; retry failed initialization; no listener, process exit or background timer in the function.
- Preserve existing local/Docker startup. Fail closed on incomplete hosted configuration.
- Cloudinary uploads keep validation, private tenant authorization and guest quotas. Track remote assets so expired/reset sessions and failed writes can retry cleanup.
- Serverless cleanup runs on authenticated daily maintenance and on new guest sessions, without relying on a live worker.
- Deploy the verified commit to API before web; probe actual guest/photo writes; retain GitHub Android/iOS builds.
- Document exact free-account setup, secrets, limits and recovery, without paid-provider instructions on the primary path.

Slices: cloud storage + tests; serverless runtime + tests; Vercel configuration/delivery; docs and full verification.

Local verification:159 tests pass (133 API +26 tooling), committed browser walkthrough passes, API-only install passes, all five workflows pass actionlint, and deployment JSON matches the official Vercel property schema. Hosted provider verification remains an owner setup step.
