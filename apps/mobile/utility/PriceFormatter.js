export function formatPrice(price, currency = "USD") {
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0)
    return "Price unavailable";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(price);
}
