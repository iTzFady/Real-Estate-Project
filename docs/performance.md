# Performance work and evidence

## Measured API bottleneck

The project browse endpoint populated every child unit even though the screen only needed a card. A controlled benchmark seeds an isolated MongoDB replica set with one developer, ten projects and 300 units (30 per project, 780-character descriptions). Each endpoint gets one warmup and five measured authenticated localhost requests.

| Endpoint       | Legacy bytes | Card-summary bytes | Payload reduction |
| -------------- | -----------: | -----------------: | ----------------: |
| Project list   |      383,141 |              3,781 |            99.01% |
| Developer list |       12,081 |                201 |            98.34% |

In the recorded comparison, project-list median time was 36.915 ms legacy versus 7.459 ms for summaries. These timings describe this fixture/machine, not a production latency promise. Byte reduction is the more stable comparison. Raw samples are in [baseline](performance-baseline.json) and [results](performance-results.json).

```bash
node apps/api/scripts/benchmark.js --summary --output docs/performance-results.json
```

This command creates and removes a temporary database, never your `MONGO_URL`. New regression tests enforce bounded payloads after hundreds of children are added, preserve full counts/prices, and verify old response representations remain compatible.

## Backend changes

- `summary=1` list reads select card fields, default to 20 records, use lean objects where appropriate and populate reference names only.
- Project summaries aggregate child counts/minimum price/currency on MongoDB, without transferring child records. Existing project-reference indexes support that relationship lookup.
- `compact=1` details retain description/counts but omit embedded child collections. Related projects/units are fetched by validated references with pagination.
- Search `q` is a trimmed, bounded, escaped, case-insensitive literal search over title/name. It applies before pagination. It is not a text-index/ranked search; substring search can scan large catalogs and needs further profiling at production volume.
- Summary/read queries have a five-second database execution bound. No shared catalog cache was added, so changes and current permissions do not wait for cache expiry.
- Images have HTTP cache headers and HTTPS proxy responses support compression.

## Client changes

- Property cards no longer instantiate maps. Maps are opened only on detail screens. This removes a native map instance per visible card; no device FPS improvement is claimed without device profiling.
- Cached `expo-image` rendering uses explicit dimensions, recycling keys and short image transitions.
- Catalog lists are virtualized, render six initial rows, load 20 records per request and offer load-more pagination. One shared browse screen replaces repeated screen implementations.
- Search waits 300 ms after typing, then filters on the server rather than searching only the first page locally.
- API client/callback identity is stable. Reads cancel when parameters/session/focus change and reject stale responses; returning from an edit refreshes the focused catalog.
- Font imports include only regular/medium/bold Inter assets rather than importing every font variant.
- Web uses route chunks and a client-only SPA export, appropriate for the authenticated catalog and offline preview. It is not an SEO-oriented public listing site.

## Motion and usability

Press feedback animates scale on the UI thread. First-screen cards have short, bounded entrance delays; long lists do not accumulate seconds of stagger. Native route transitions are short and turn off for reduced-motion users. Cards, buttons and form controls have visible, accessible labels; empty/failure/loading states are designed explicitly. Browser checks cover 320, 768 and 1440 px widths, detail navigation, search, sign-in/demo state and reduced motion.

These changes target measured payload cost and obvious per-card rendering work. They do not establish “best possible performance,” a Lighthouse budget, production p95 latency or device frame-rate guarantees. Repeat the benchmark and device/browser profiling with real inventory and traffic before setting those budgets.
