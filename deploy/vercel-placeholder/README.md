# Real Estate landing page

Static, dependency-free product entry page. Preview locally from the repository root:

```bash
python3 -m http.server 4175 --directory deploy/vercel-placeholder
```

Open `http://localhost:4175`. All images, styles, scripts and fonts are local. The bundled Manrope Latin font is distributed under the adjacent SIL Open Font License. The property photograph and marketplace screenshot come from this repository; they are illustrative product visuals, not offers of an available property.

The primary **Open web app** links point to `/welcome`; the Web, Android and iOS section distinguishes the browser experience, APK builds and Mac simulator builds. Publish the complete prepared web export to provide the app shell at `/welcome`. The GitHub delivery workflow calls `scripts/prepare-web.cjs` after the Expo export. It keeps the landing at `/`, retains the entry links to `/welcome`, preserves the Expo HTML as `app.html` and copies the correct Vercel route configuration. Existing app routes, including account links, keep using the Expo shell.

Do not upload this folder over a connected application as a routine update: use **Deploy web and API** for the full release. This folder is only the standalone first deployment and the canonical landing source.


When deploying this standalone folder, explicitly choose its config to avoid inheriting the monorepo API config:

```bash
cd deploy/vercel-placeholder
npx --workspaces=false vercel@68.5.0 deploy --prod --cwd "$PWD" --local-config "$PWD/vercel.json"
```
