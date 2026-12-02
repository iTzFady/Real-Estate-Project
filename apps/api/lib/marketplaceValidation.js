const v = require("./validation");
// ISO 3166-1 alpha-2, explicit allowlist (not arbitrary Intl region labels).
const countries = new Set(
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(
    " ",
  ),
);
const currencies = new Set(Intl.supportedValuesOf("currency"));
function choice(value, field, values) {
  if (typeof value !== "string" || !values.includes(value)) v.fail(`Invalid ${field}`);
  return value;
}
function country(value) {
  if (typeof value !== "string" || !countries.has(value))
    v.fail("Use an ISO country code such as EG or DE");
  return value;
}
function currency(value) {
  if (typeof value !== "string" || !currencies.has(value))
    v.fail("Use a supported ISO currency code");
  return value;
}
const editable = [
  "reference",
  "title",
  "description",
  "country",
  "city",
  "address",
  "propertyType",
  "offerType",
  "price",
  "currency",
  "area",
  "areaUnit",
  "bedrooms",
  "bathrooms",
  "rentPeriod",
];
function listing(body, previous) {
  const result = previous ? { ...previous } : {};
  for (const field of editable) if (Object.hasOwn(body, field)) result[field] = body[field];
  for (const [field, max] of [
    ["reference", 64],
    ["title", 160],
    ["description", 5000],
    ["city", 120],
    ["address", 300],
  ])
    result[field] = v.text(result[field], field, max);
  result.country = country(result.country);
  result.currency = currency(result.currency);
  result.propertyType = choice(result.propertyType, "propertyType", [
    "apartment",
    "house",
    "land",
    "commercial",
  ]);
  result.offerType = choice(result.offerType, "offerType", ["sale", "rent"]);
  result.areaUnit = choice(result.areaUnit, "areaUnit", ["sqm", "sqft"]);
  result.price = v.number(result.price, "price in minor units", 1, Number.MAX_SAFE_INTEGER);
  if (!Number.isSafeInteger(result.price))
    v.fail("price must be an integer in currency minor units");
  result.area = v.number(result.area, "area", Number.MIN_VALUE, 1e9);
  for (const field of ["bedrooms", "bathrooms"])
    if (result[field] !== undefined) {
      result[field] = v.number(result[field], field, 0, 1000);
      if (!Number.isInteger(result[field])) v.fail(`${field} must be an integer`);
    }
  // Changing a rental to sale explicitly clears the old period, never silently discards a supplied period.
  if (result.offerType === "sale") {
    if (body.rentPeriod !== undefined && body.rentPeriod !== null)
      v.fail("Sale listings cannot have rentPeriod");
    delete result.rentPeriod;
  } else
    result.rentPeriod = choice(result.rentPeriod, "rentPeriod", ["day", "week", "month", "year"]);
  return Object.fromEntries(
    editable.filter((key) => result[key] !== undefined).map((key) => [key, result[key]]),
  );
}
function version(value) {
  const n = v.number(value, "version", 0, Number.MAX_SAFE_INTEGER);
  if (!Number.isSafeInteger(n)) v.fail("Invalid version");
  return n;
}
function date(value, field) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(value) ||
    !Number.isFinite(Date.parse(value))
  )
    v.fail(`${field} must be an ISO UTC timestamp`);
  const parsed = new Date(value);
  if (parsed.toISOString().slice(0, 19) !== value.slice(0, 19))
    v.fail(`${field} is not a valid calendar timestamp`);
  return parsed;
}
function pagination(query) {
  const page = v.integer(query.page, "page", 1, 10000);
  const limit = v.integer(query.limit, "limit", 20, 50);
  return { page, limit, skip: (page - 1) * limit };
}
module.exports = { ...v, country, currency, choice, listing, editable, version, date, pagination };
