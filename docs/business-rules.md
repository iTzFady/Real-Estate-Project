# Business rules and real estate concepts

> Marketplace update: this guide primarily describes the preserved project catalog. See [marketplace.md](marketplace.md) for agency isolation, sale/rental listings, lead management, country gates and email recovery; [launch-checklist.md](launch-checklist.md) lists remaining production gates.


## Product scope

The implemented product is a **project-based property sale catalog**. It lets authenticated visitors browse units, developers, projects and zones; trusted administrators create, edit and remove those records. This scope is inferred from the existing screens and relationships. No target country was confirmed during this work, so the software does not assert country-specific transaction rules.

A developer builds or develops a project. A project can contain many individual units. A geographic zone groups developments. The developer is not necessarily the owner, seller or marketing broker. The account role `admin` means catalog maintenance permission only.

The model intentionally retains the original one-developer/one-zone-per-project structure. That is a product constraint, not a universal real estate rule: joint ventures, cross-zone developments and resale properties without a developer project would need different modeling.

## How to enter inventory

1. Register an account and have a trusted operator grant it the administrator role.
2. Create the developer and the geographic zone, each with a name, description and image/logo.
3. Create a project selecting that developer and zone.
4. Create a unit selecting the project, title, description, full asking price, currency, location and image.
5. Browse the catalog or search nearby units. The mobile form fills developer and zone from the project; the API enforces the same rule.

For example, Project A belongs to Developer A in Zone A. A unit in Project A must also reference Developer A and Zone A. Submitting Developer B for that unit returns 400. Moving the unit to Project B updates its inherited developer and zone together.

## Enforced catalog rules

| Rule                               | Behavior                                                                                                             |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Read permissions                   | Every catalog read requires a valid authenticated user                                                               |
| Write permissions                  | Create, update and delete require the current database role `admin`                                                  |
| Project references                 | Both developer and zone must exist                                                                                   |
| Unit references                    | Project is required and must exist; developer and zone are inherited from it                                         |
| Contradictory submitted references | Rejected, rather than silently saved                                                                                 |
| Project reassignment               | Developer/zone changes blocked with 409 while child units exist; empty projects may be corrected                     |
| Parent deletion                    | Developer, zone or project cannot be deleted with dependent projects/units; returns 409                              |
| Legacy direct unit references      | Still block developer/zone deletion even if the unit has no project                                                  |
| Legacy orphan repair               | Units with missing old parents may be deleted or moved into a valid project; missing new parents are always rejected |
| Required text                      | Trimmed, nonblank strings; names/titles/city/region max 200, descriptions max 5000 characters                        |
| Asking price                       | Required positive finite number, at most `Number.MAX_SAFE_INTEGER`                                                   |
| Currency                           | Explicit supported code: USD, EGP, EUR, GBP, SAR or AED; defaults to USD for compatibility                           |
| Coordinates                        | Longitude −180…180, latitude −90…90; zero and negatives are valid; update both together                              |
| Location storage                   | GeoJSON `Point`, `[longitude, latitude]`                                                                             |
| Images                             | Required at creation; optional replacement at update, max 5 MiB, JPEG/PNG/WebP MIME and signature checks             |
| Editing                            | Unknown fields and database operators are rejected; raw location/image paths cannot be injected                      |
| Starting price                     | Minimum valid unit asking price only when populated units have one currency; null for empty/mixed currency projects  |

These rules apply to application writes through the service. Manual database scripts can bypass them. Catalog writes are transactional and touch parent records, preventing deletion/reassignment races between concurrent application requests. See architecture for details.

## Price meaning and limits

`price` means the asking price for the entire unit in `currency`. It is not a price per square meter, monthly rent, deposit, down payment or payment-plan installment. Currency formatting is presentation; the app performs no exchange-rate conversion. USD remains the default because the original client displayed USD. Do not automatically label existing data EGP or another currency merely because the operator is in Egypt.

The price is an advertisement, not a financial ledger. JavaScript/MongoDB numeric storage can approximate decimal fractions. Payment accounting would need an agreed money representation, currency precision, rounding rules and immutable transaction records before implementation.

A purchase can involve additional costs and financing beyond the advertised property price. As a US-specific example, the CFPB distinguishes sale price, down payment and closing costs in its [Loan Estimate explanation](https://www.consumerfinance.gov/owning-a-home/loan-estimate/). This is an illustration of separate concepts, not a rule applied to Egypt or other markets. This catalog calculates none of those amounts.

## Availability and real transactions

There is currently no `available`, `reserved`, `sold` or `withdrawn` state, no booking flow and no buyer agreement. A displayed record proves only that an administrator entered it. Deleting a listing does not record a completed sale. The app also does not verify ownership, developer authorization, marketing rights, title, permits or listing accuracy.

Before adding transactions, specify separate entities and workflows for property inventory, sale/rental offers, inquiries, reservations, contracts and payments. An inquiry should not consume inventory. A reservation would require atomic allocation, expiry and cancellation behavior. A completed sale would require explicit evidence and an immutable history, rather than deletion.

## Decisions needed before expanding the product

- Confirm country, cities, language, default currency and which prices include fees/taxes.
- Decide whether to support resale/standalone properties, rentals, developer stock, or multiple listing types.
- Define unit attributes: property type, area and unit of measure, bedrooms, bathrooms, floor, address, finishing and handover dates.
- Define who can publish: a single internal catalog team, multiple agencies, or verified owners/developers. The current app has one shared catalog; it is not tenant-isolated.
- Decide duplicate detection and identity, e.g. building/unit number within a project. Titles are currently nonunique.
- Define listing lifecycle, publishing approval and audit history before claiming live availability.
- Specify installments, deposits, commissions, taxes, cancellation and transfer terms only for the intended market and obtain local professional review.

These are explicit gaps and product decisions, not hidden assumptions implemented as universal real estate rules.
