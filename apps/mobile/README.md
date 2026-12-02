# Mobile workspace

Expo SDK 58 / React Native application. See the [root quick start](../../README.md) and [architecture](../../docs/architecture.md).

Install dependencies from the root with `npm ci`. Configure `.env.local` from `.env.example`. Run `npm run dev:mobile` from the root, or `npm start` here. The API base URL is the origin, e.g. `http://localhost:3000/`, without `/api`.

`npm run lint` checks every source folder. `npm run build` exports Android/iOS JavaScript and assets; native store builds still require Android/iOS tooling and signing. `npm run build:web` exports the client-only browser SPA variant, which uses a coordinate/map link rather than native map views.

See [release setup](../../docs/release.md) for standalone APK previews, the offline demo and signed production builds.
