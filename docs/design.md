# Interface and motion

The interface keeps the original blue identity and adds a consistent navy/white palette, warm accent, Inter type hierarchy and restrained rounded surfaces. Shared colors/radii are in `apps/mobile/theme/tokens.js`.

The browse experience leads with search and four collection tabs: Properties, Projects, Developers and Neighborhoods. Property cards prioritize image, asking price, title, location and developer. They do not invent bedrooms, area, verification badges or availability data absent from the model. Tablet/desktop layouts use multiple columns; phones use one column.

Detail screens share a large image, clear title/price/count panel, description, linked developer/zone, location and paginated related records. Admin removal asks for confirmation and keeps conflict errors visible. Forms share focus states, validation messages and primary actions. Login/registration use a split image/form composition on larger screens.

Motion is intended to clarify interaction: spring press feedback, short card entrances, cached-image fades and brief route transitions. Reduced-motion preferences disable route movement and entrance motion. The offline demo is labeled on browse/detail screens and never grants edit privileges.

Actual listing photos come from administrators. Missing images and the preview's fictional listings use the repository's existing property photo. The redesign adds no external photo tracking, analytics or remote image-generation dependency.


## Recruiter entry

The showcase entry places its start/continue action directly below the headline with a concise private-session notice. An existing illustrative property photograph carries the visual emphasis; guidance and role steps remain secondary. Its Inter/navy/blue tokens match the application, images have explicit dimensions and caching, and the single short entrance respects reduced motion. Browser checks cover CTA visibility and overflow at320/768/1440. The polish follows the [unslop](https://heydamir.design/unslop) skill principles by Damir Sokolovsky (CC BY4.0): quiet chrome, product-specific imagery and deliberate spacing. No source image is represented as an actual available property.


## Application identity

The installed app, welcome screen, splash screen and favicon use Real Estate branding. A committed SVG house mark in `apps/mobile/assets/brand` is exported to opaque iOS/app icons, transparent Android adaptive/themed assets and a splash mark. Regenerate the PNGs with `node scripts/generate-brand.cjs` after installing Chromium for Playwright. These replace the framework starter icon; preview application IDs remain separate to allow side-by-side installation without changing the product display name.


## Public landing page

`deploy/vercel-placeholder` is the canonical, self-contained product landing page. Warm white, navy/blue, locally hosted Manrope, the existing property photograph and an actual marketplace screenshot give it a consistent product identity without fabricated testimonials or listing claims. The layout introduces property discovery, inquiries and agency workflows, with mobile modal navigation, native FAQ disclosure, visible keyboard focus, scroll entrances and reduced-motion support. Its first deployment works without an API. Verified web delivery preserves this page at `/` and opens the Expo experience at `/welcome`; app deep links retain their separate SPA shell.
