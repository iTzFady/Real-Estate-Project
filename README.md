# Real Estate

[![CI](https://github.com/iTzFady/Real-Estate-Project/actions/workflows/ci.yml/badge.svg)](https://github.com/iTzFady/Real-Estate-Project/actions/workflows/ci.yml)
[Web app](https://real-estate-teal-eight.vercel.app) · [Download Android APK](https://github.com/iTzFady/Real-Estate-Project/releases/latest/download/real-estate.apk) · [Android builds](https://github.com/iTzFady/Real-Estate-Project/actions/workflows/android-production.yml) · [iOS app](https://github.com/iTzFady/Real-Estate-Project/actions/workflows/ios-simulator.yml) · [Downloads](https://github.com/iTzFady/Real-Estate-Project/releases)

A property marketplace for buyers and agency teams. Discover homes across countries, send inquiries, manage property listings and follow up with customers from one workspace. Built with Expo SDK58 / React Native, Express5 and MongoDB in a single npm workspace.

![Real Estate welcome screen](docs/images/welcome.png)

## Features

- Country-aware sale and rental listings with explicit currencies, area, property details and photo galleries.
- Separate agency workspaces, owner/agent permissions and agency review.
- Draft, published, withdrawn and closed listing lifecycle, versioned edits and transactional audit records.
- Customer inquiries, lead assignment, viewing/follow-up dates, private notes and paginated activity history.
- Guest access with independent workspaces, account switching, session expiry and reset.
- Responsive web, Android and iOS interfaces with cached images and reduced-motion support.
- Account-based registration, email verification and password recovery when configured.
- Automated quality checks, Android/iOS builds and verified-revision web/API deployments.

[User guide](docs/user-guide.md) · [Deployment setup](docs/deployment.md) · [API and business rules](docs/marketplace.md) · [Documentation index](docs/README.md)

## Run locally

Requires Node22 LTS, npm and Docker Compose, or an existing MongoDB replica set.

```bash
nvm use
npm ci
cp apps/api/.env.example apps/api/.env
cp apps/mobile/.env.example apps/mobile/.env.local
# Generate a secret, then set JWT_SECRET in apps/api/.env:
node -e 'console.log(require("node:crypto").randomBytes(48).toString("hex"))'
docker compose up -d --wait
npm run dev:guest
```

Open Expo's web URL and choose **Explore properties**. This command enables isolated guest access for both processes. For a physical phone, supply your computer's reachable LAN API origin as `EXPO_PUBLIC_API_URL`; Android emulators can use `http://10.0.2.2:3000/`. Public Expo variables must never contain credentials.

For ordinary account-based operation, leave both backend guest flags and the frontend guest flag false and run `npm run dev`. Registration always creates a normal user. Production account recovery requires the email configuration in [deployment setup](docs/deployment.md). To grant a registered ordinary account platform administration explicitly:

```bash
npm run admin --workspace @real-estate/api -- you@example.com admin
```

## Development commands

Run these at the repository root. Use the root lockfile for both applications.

| Command | Purpose |
| --- | --- |
| `npm run dev:guest` | Start API + web with independent guest workspaces |
| `npm run dev` | Start the account-based API and Expo development server |
| `npm run dev:api` / `npm run dev:mobile` | Start one application |
| `npm run android` / `npm run ios` | Build and launch native development apps |
| `npm run web` | Browser development server |
| `npm run check` | API syntax, mobile lint and isolated database/tooling tests |
| `npm run test:e2e` | Build and verify guest workflows in Chromium |
| `npm run build:web` | Export the web application |
| `npm run build:mobile` | Export Android/iOS JavaScript and assets |
| `npm start --workspace @real-estate/api` | Start the API with production validation |
| `npm run audit:data --workspace @real-estate/api` | Read-only legacy data audit |

Install the browser once with `npx playwright install chromium` before `npm run test:e2e`. Browser tests start their own API, temporary MongoDB replica set and upload directory. They do not use your configured database or email provider. CI includes this browser workflow before automatic deployment.

## Build and deploy

Follow [deployment setup](docs/deployment.md) once to configure MongoDB Atlas Free, Vercel Hobby and Cloudinary Free plus the GitHub secrets and variables. The setup guide lists every required value.

The protected default branch deploys through Vercel’s native Git connection using separate API and web roots; no GitHub Vercel token is needed for this path. The web build waits for the matching API revision and a temporary-session/photo-write smoke before publication. See [Git deployment](docs/vercel-git-deploy.md). Android production automation builds a permanently signed APK/AAB and tests startup before publishing; [signing and recovery](docs/android-production.md) describes ownership. GitHub also builds an unsigned iOS simulator app. Physical-iPhone distribution requires Apple signing/TestFlight setup.

The public root is the Real Estate landing page; **Explore properties** opens the mode-aware application entry at `/app`. The landing page stays in place on later deployments. The hosted URL belongs to your configured Vercel web project. No cloud deployment or signed store submission is implied by local build results. Technical guest-data boundaries and account-based deployment requirements are documented separately from the application interface.

```mermaid
flowchart LR
  Client[Web and native apps] --> API[Vercel Express API]
  API --> DB[(MongoDB Atlas)]
  API --> Files[Cloudinary photos]
  CI[GitHub verified CI] --> API
  CI -->|after API smoke| Web[Vercel web]
  Web --> API
  Native[GitHub Android and iOS builds] --> Client
```

## Repository

```text
apps/api/       API routes, domain services, models and database tests
apps/mobile/    Expo screens, components, hooks and native configuration
e2e/            Isolated browser server and application workflow test
scripts/        Development, release and deployment tooling
docs/           Architecture, API, operation and deployment guides
```

The original project/developer/unit catalog remains separate from agency-owned listings. No automatic migration assumes ownership, availability or currency scale. See [migration](docs/migration.md), [architecture](docs/architecture.md), [performance results](docs/performance.md) and [verification](docs/verification.md) for implementation details and limits.
