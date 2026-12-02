const textKeys = [
  "reference",
  "title",
  "description",
  "city",
  "address",
  "propertyType",
  "offerType",
  "currency",
  "areaUnit",
];
export function initialFields(item, country) {
  return {
    reference: "",
    title: "",
    description: "",
    country,
    city: "",
    address: "",
    propertyType: "apartment",
    offerType: "sale",
    currency: "",
    areaUnit: "sqm",
    ...item,
    rentPeriod: item?.rentPeriod || "month",
    price: item?.price === undefined ? "" : String(item.price),
    area: item?.area === undefined ? "" : String(item.area),
    bedrooms: item?.bedrooms === undefined ? "" : String(item.bedrooms),
    bathrooms: item?.bathrooms === undefined ? "" : String(item.bathrooms),
  };
}

export function listingPayload(fields, agency) {
  const body = Object.fromEntries(textKeys.map((key) => [key, String(fields[key] || "").trim()]));
  body.country = agency.country;
  body.currency = body.currency.toUpperCase();
  if (textKeys.some((key) => !body[key])) throw new Error("Complete all required listing fields.");
  if (
    !/^\d+$/.test(fields.price) ||
    !Number.isSafeInteger(Number(fields.price)) ||
    Number(fields.price) <= 0
  )
    throw new Error("Price must be a positive whole number in minor currency units.");
  if (
    !/^\d+(\.\d+)?$/.test(fields.area) ||
    !Number.isFinite(Number(fields.area)) ||
    Number(fields.area) <= 0
  )
    throw new Error("Area must be a positive number.");
  if (!/^[A-Z]{3}$/.test(body.currency))
    throw new Error("Enter a three-letter currency code, for example EGP or USD.");
  body.price = Number(fields.price);
  body.area = Number(fields.area);
  for (const key of ["bedrooms", "bathrooms"])
    if (fields[key] !== "") {
      if (!/^\d+$/.test(fields[key])) throw new Error(`${key} must be a nonnegative whole number.`);
      body[key] = Number(fields[key]);
    }
  if (body.offerType === "rent") body.rentPeriod = fields.rentPeriod;
  return body;
}
