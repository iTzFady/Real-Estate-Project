# Use Real Estate

Open Real Estate and choose **Explore properties**. No registration, password, email verification or real personal information is needed. Each guest gets a private two-hour workspace; role changes remain inside that session.

1. **Buyer:** filter the property marketplace by country or sale/rent, open a property and send an inquiry. The first preloaded property already has an inquiry, so use another property to create a new one.
2. **Egypt agency owner:** choose **Switch workspace**, then select the agency owner. Open Agency workspace → Leads, find the inquiry, assign it, record contact/viewing/follow-up and add a note. Try the paginated full activity history. Edit a listing or create a draft, upload a photo and publish it after the authorization confirmation.
3. **Egypt agency agent:** compare permissions. Agents can work on their agency's listings/leads, while team management remains an owner action.
4. **Germany agency owner:** inspect a separate agency and EUR sale/rental listings. Its private workspace is different from the Egypt agency's. Switch back to Buyer to see your inquiry's public status without staff-only notes.
5. **Agency reviewer:** first create a pending agency as Buyer from My agencies, then switch to Reviewer and approve it. This reviewer can affect only the current guest workspace.

**Reset workspace** discards this session and creates fresh fixtures. **Sign out** revokes all five identities and removes sample records/files. Expired sessions also lose access and are cleaned by the API. Guest workspaces use preloaded records and retain messages within the workspace. Account-based deployments can use persistent records. Payment processing is not implemented.

## Web, Android and iOS

The web URL is the quickest way to open the app, including from an iPhone browser. Android previews are standalone APKs: install directly, no Expo Go required. Set up the hosted backend before building connected native previews; otherwise the GitHub workflows deliberately produce an offline legacy-catalog preview.

The GitHub iOS artifact is an unsigned ARM64 simulator app for an Apple Silicon Mac with Xcode. It cannot be installed on an iPhone. A signed TestFlight build requires the optional Expo/Apple setup in [the hosting guide](deployment.md).

## Implementation reference

| Concern | Source / evidence |
| --- | --- |
| Monorepo and independent deployable runtimes | Root workspaces; [architecture](architecture.md) |
| Tenant scope, transactions and stale-write protection | [marketplace service](../apps/api/services/marketplace.js) and [regression tests](../apps/api/test/marketplace.test.js) |
| Private visitor sessions, cleanup, quotas and scoped reviewer | [showcase service](../apps/api/services/showcase.js) and [showcase tests](../apps/api/test/showcase.test.js) |
| Account recovery outside showcase-only mode | [account service](../apps/api/services/account.js) and [tests](../apps/api/test/account.test.js) |
| Responsive UI, cached images and reduced motion | [mobile components](../apps/mobile/components) and [design guide](design.md) |
| Browser regression in CI | [Playwright walkthrough](../e2e/application.spec.cjs), isolated [fixture server](../e2e/server.cjs) |
| Build/deployment gates and exact-revision smoke checks | [workflows](../.github/workflows) and [deploy helper tests](../scripts/deploy-application.test.cjs) |
| Measured legacy-catalog performance improvements | [performance results](performance.md) |
| Reproduce locally | [root README](../README.md) and `npm run dev:guest` |

No cloud success is asserted by the presence of workflow files: actual Actions/deployment logs establish that after the maintainer completes hosting setup.
