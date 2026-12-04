# API reference

> Marketplace update: this guide primarily describes the preserved project catalog. See [marketplace.md](marketplace.md) for agency isolation, sale/rental listings, lead management, country gates and email recovery; [launch-checklist.md](launch-checklist.md) lists remaining production gates.


Base origin example: `http://localhost:3000`. All paths below are exact paths, including `/api`. The existing singular resource/action routes are preserved for client compatibility. Do not use the old README's `/auth` or plural resource paths.

## Authentication

Login and registration share a database-backed fixed-window IP limit (20 requests per 15 minutes in production by default; configurable). Proxy IP trust must be configured narrowly. See [release operations](release.md).

Protected requests require `Authorization: Bearer <token>`. Tokens are HS256 JWTs valid for 24 hours, with a unique token ID per sign-in. The server loads the current user and role from the database on every request, so removing an account or revoking its role takes effect immediately on the next request. Logout stores a hash of the bearer token with a TTL expiry, revoking that token across server instances. Other sign-ins stay valid.

| Method and path            | Access        | Input                            | Success                                                   |
| -------------------------- | ------------- | -------------------------------- | --------------------------------------------------------- |
| `POST /api/users/register` | Public        | JSON `name`, `email`, `password` | 201 `{message:"User Registered",code:"USER_REGISTERED"}`  |
| `POST /api/users/login`    | Public        | JSON `email`, `password`         | 200 `{token,user:{id,name,role},code:"LOGIN_SUCCESSFUL"}` |
| `POST /api/users/logout`   | Authenticated | —                                | 204; revoke this token                                    |
| `GET /api/users/profile`   | Authenticated | —                                | 200 `{id,name,email,role}`                                |
| `GET /api/users/verify`    | Authenticated | —                                | 200 `{valid:true}`                                        |

Registration accepts no extra fields, including `role`. Name must be nonblank (max 200 characters); email is trimmed and lowercased (max 254, basic syntax validation). Registration passwords require at least eight characters and at most 72 UTF-8 bytes, the bcrypt boundary. Login accepts existing shorter passwords but rejects nonstring, empty or oversized values. Passwords are never trimmed. Stored hashes are never included in profile responses.

Duplicate email (including a concurrent duplicate registration) returns 400 with `code:"EMAIL_ALREADY_USED"`. Syntactically valid but incorrect login credentials return 401 with `code:"INVALID_CREDENTIALS"`. Malformed payloads return 400. Missing, malformed, expired or invalid bearer authentication returns 401 with `code:"INVALID_TOKEN"`.

## Common catalog endpoints

For each `<resource>` in `developer`, `zone`, `project`, `unit`:

| Method and path                             | Access        | Success                |
| ------------------------------------------- | ------------- | ---------------------- |
| `POST /api/<resource>/create`               | Admin         | 201 created document   |
| `GET /api/<resource>/list?page=1&limit=100` | Authenticated | 200 array of documents |
| `GET /api/<resource>/list/:id`              | Authenticated | 200 document           |
| `POST /api/<resource>/update/:id`           | Admin         | 200 updated document   |
| `DELETE /api/<resource>/delete/:id`         | Admin         | 204, no body           |

IDs are 24 hexadecimal characters, case insensitive. Invalid IDs return 400; valid IDs naming missing targets return 404. Lists are ordered by `_id`, with page ≥1 (max 1,000,000), limit 1–100; default page 1, limit 100. List responses remain arrays without a total count for compatibility. Clients should fetch successive pages until a short page is received. The mobile catalog uses `summary=1`, 20-record pages, load-more and debounced server search. Nearby search shows the first 20 results for the selected radius.

Create accepts multipart form-data, including the required image file. Update accepts JSON or multipart. Images are optional on update; an image-only multipart replacement is supported. Empty updates without an image return 400. All inputs are allowlisted: unknown fields, `_id`, `__v`, timestamps, `$set` and raw `location`/stored image paths return 400.

## Compact reads and server search

`GET /api/<resource>/list?summary=1` returns card fields without long descriptions or child arrays and defaults to 20 records. Projects include `unitCount`, `startingPrice` and `startingCurrency`; prices/currencies are null for empty or mixed-currency projects. Developers include project counts without embedded projects. Unit references include names only. Omit `summary` to retain the original populated response.

`q` searches title (units) or name (other resources) with a case-insensitive escaped literal substring, trimmed to at most 100 characters. Arrays/objects, excessive strings and invalid summary flags return 400. Project lists also accept `developerId`/`zoneId` so clients can page related projects; unit reference filters continue to work.

`GET /api/<resource>/list/:id?compact=1` retains detail description and computed counts/prices but omits embedded child collections. Fetch related records with filtered summary lists. Omit `compact` to preserve legacy detail representations. Invalid flags return 400.

## Writable fields

Fields marked required apply to creation. Updates accept subsets, subject to relationship validation. Document timestamps are server-managed.

| Resource  | Text fields                                                                                                                                                                        | File field       |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Developer | `name` required, `description` required                                                                                                                                            | `logo` required  |
| Zone      | `name` required, `description` required, `city`, `region`                                                                                                                          | `image` required |
| Project   | `name` required, `description` required, `developer` required ID, `zone` required ID                                                                                               | `image` required |
| Unit      | `title` required, `description` required, `project` required ID, `price` required, `currency`, `latitude` required, `longitude` required, optional matching `developer`/`zone` IDs | `image` required |

Text strings are trimmed and must be nonblank. Max description length is 5000; other text fields 200. Price must be positive, finite and ≤9,007,199,254,740,991. Numeric strings must be ordinary decimal numbers; empty strings, exponents, partial numbers such as `30junk`, arrays and objects are rejected. Currency is one of USD/EGP/EUR/GBP/SAR/AED and defaults to USD. Coordinates use latitude −90…90 and longitude −180…180, inclusive; zero is valid. Updating either coordinate requires both.

Developer and zone are derived from the selected project for units. A supplied contradictory reference returns 400. Project references must exist. Changing a nonempty project's developer/zone or deleting a parent with dependents returns 409. Moving a unit to another valid project updates all inherited references atomically. See [business rules](business-rules.md) for legacy repair and scope.

## Read representations

Documents contain `_id` plus their schema fields. Some Mongoose documents also expose a virtual `id`; use `_id` for catalog references. Do not depend on `__v` or virtual `id` in aggregation responses. Update/create responses are not guaranteed to populate references; fetch details if needed.

| Resource  | Populated/derived data on list/details                     |
| --------- | ---------------------------------------------------------- |
| Developer | `projects`, `projectCount`                                 |
| Zone      | `projectCount`, `unitCount`                                |
| Project   | `developer`, `zone`, `units`, `unitCount`, `startingPrice` |
| Unit      | `project`, `developer`, `zone`                             |

`startingPrice` is null with no priced units or multiple currencies; otherwise the minimum valid price. Inspect the units for its currency. There is no currency conversion. `location` is `{type:"Point",coordinates:[longitude,latitude]}`.

File paths are relative strings such as `uploads/units/<uuid>.png`. Join them to the API origin with one slash. Images are publicly served through `/uploads/...`; authentication protects catalog API metadata, not image URLs. Do not upload private documents or ownership records there.

## Unit filtering

`GET /api/unit/list` accepts `developerId`, `zoneId` and `projectId`. Filters are combined with AND and validated as IDs. They filter the actual `developer`, `zone` and `project` reference fields.

```text
/api/unit/list?developerId=<id>&zoneId=<id>&page=1&limit=20
```

## Nearby search

`GET /api/unit/search` requires authentication.

| Query parameter                      | Meaning                                       |
| ------------------------------------ | --------------------------------------------- |
| `userLat`, `userLng`                 | Required numeric latitude and longitude       |
| `radius`                             | Radius in kilometers, >0 and ≤200; default 10 |
| `page`                               | Integer 1…1,000,000; default 1                |
| `limit`                              | Integer 1…100; default 20                     |
| `developerId`, `zoneId`, `projectId` | Optional validated filters                    |

Returns 200:

```json
{
  "meta": { "page": 1, "limit": 20, "total": 1 },
  "data": [
    {
      "_id": "<unit-id>",
      "title": "Garden apartment",
      "price": 1250000,
      "currency": "EGP",
      "image": "uploads/units/<uuid>.png",
      "location": { "type": "Point", "coordinates": [31, 30] },
      "developer": { "_id": "<developer-id>", "name": "Developer A" },
      "zone": { "_id": "<zone-id>", "name": "Zone A" },
      "project": { "_id": "<project-id>", "name": "Project A" },
      "distanceMeters": 0,
      "distanceKm": 0
    }
  ]
}
```

`total` counts all matching units inside the radius before pagination. Results sort by distance then `_id`. Distance is spherical geographic distance, not road distance or travel time. The `location` 2dsphere index must exist.

## Uploads, errors and health

Uploads accept one file with declared MIME JPEG/PNG/WebP, matching leading signature, maximum 5 MiB. Generated names prevent using client filenames as storage paths. Files written for rejected create/update requests are cleaned up. Signature checking is not full decoding or malware scanning; old/replaced/deleted successful assets are retained for operator-managed cleanup.

| Status | Meaning                                                                              |
| ------ | ------------------------------------------------------------------------------------ |
| 400    | Invalid body/query/ID/reference, unsupported image, unknown field or duplicate email |
| 401    | Authentication failure or invalid login credentials                                  |
| 403    | Current user lacks admin permission                                                  |
| 404    | Missing route/target                                                                 |
| 409    | Dependent records block deletion or project reassignment                             |
| 413    | Upload/body too large                                                                |
| 429    | Combined login/registration IP allowance exceeded; see `Retry-After`                 |
| 500    | Unexpected server/database failure; generic message                                  |

Validation/conflict errors use `{message:"..."}`; auth errors may use `{error:"...",code:"..."}`. Clients should use `message || error` for display. `GET /health` is public and returns `{status:"ok"}` with 200 while Mongoose is connected, otherwise 503 `{status:"unavailable"}`. It is a connection-readiness check, not a full database read/write probe.

## Example requests

```bash
curl -X POST http://localhost:3000/api/users/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"you@example.com","password":"your-password"}'

# Export TOKEN locally from the login response; never commit it.
curl http://localhost:3000/api/project/list \
  -H "Authorization: Bearer $TOKEN"

curl -X POST http://localhost:3000/api/unit/create \
  -H "Authorization: Bearer $TOKEN" \
  -F 'title=Garden apartment' -F 'description=Three bedroom apartment' \
  -F "project=$PROJECT_ID" -F 'price=1250000' -F 'currency=EGP' \
  -F 'latitude=30' -F 'longitude=31' -F 'image=@/path/to/photo.png'

curl 'http://localhost:3000/api/unit/search?userLat=30&userLng=31&radius=10&page=1&limit=20' \
  -H "Authorization: Bearer $TOKEN"
```

## Browser sessions

`GET /api/users/session` returns `{authenticated: false}` for an absent/expired session or `{authenticated: true}` for a valid session. It contains no credential or user profile. Unexpected storage failures remain 5xx.

Browser clients send `X-Client-Platform: web` with credentials enabled. Login, guest creation and guest role switching return `session: true` instead of a bearer `token`; HttpOnly cookies carry authentication. Login rotates the opaque cookie, while guest role switching retains it. Cookie-authenticated mutations require the exact configured Origin. Production web clients should use the prepared same-origin `/api/*` proxy. Native clients retain the existing bearer contract and must continue storing credentials in SecureStore.

Health responses additionally report `features.browserSessions`, `features.guestAccess` and `features.permanentAccounts` as public capability flags, with `Cache-Control: no-store`. These flags do not replace full deployment or email-delivery verification.
