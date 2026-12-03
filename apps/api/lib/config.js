function config(env = process.env) {
  const production = env.NODE_ENV === "production";
  const storage = env.UPLOAD_STORAGE || "local";
  if (!["local", "cloudinary"].includes(storage)) throw new Error("Invalid UPLOAD_STORAGE");
  if (storage === "cloudinary") require("./cloudinary").credentials(env);
  if (
    env.VERCEL === "1" &&
    (storage !== "cloudinary" ||
      env.SHOWCASE_ONLY !== "true" ||
      !env.CRON_SECRET ||
      env.CRON_SECRET.length < 32)
  )
    throw new Error(
      "Vercel requires Cloudinary, guest-only mode and a random CRON_SECRET of at least 32 characters",
    );
  for (const name of ["SHOWCASE_ENABLED", "SHOWCASE_ONLY"]) {
    if (env[name] !== undefined && !["true", "false", ""].includes(env[name]))
      throw new Error(`${name} must be true or false`);
  }
  const showcaseEnabled = env.SHOWCASE_ENABLED === "true";
  const showcaseOnly = env.SHOWCASE_ONLY === "true";
  if (showcaseOnly && !showcaseEnabled) throw new Error("SHOWCASE_ONLY requires SHOWCASE_ENABLED");
  const origins = (env.CLIENT_URL || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const origin of origins) {
    let url;
    try {
      url = new URL(origin);
    } catch {
      throw new Error("CLIENT_URL must contain valid HTTP or HTTPS origins without paths");
    }
    if (
      url.origin !== origin ||
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    )
      throw new Error("CLIENT_URL must contain comma-separated origins without paths");
    if (production && url.protocol !== "https:")
      throw new Error("Production CLIENT_URL must use HTTPS");
  }
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("PORT must be a valid TCP port");
  const authMax = Number(env.AUTH_RATE_LIMIT_MAX || (production ? 20 : 100));
  if (!Number.isInteger(authMax) || authMax < 1 || authMax > 1000)
    throw new Error("Invalid AUTH_RATE_LIMIT_MAX");
  // Trust only explicit proxy IPs/subnets. A blanket true trusts forged headers.
  const trustProxy = env.TRUST_PROXY
    ? env.TRUST_PROXY.split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : false;
  if (
    trustProxy &&
    trustProxy.some((value) =>
      ["true", "false", "0", "1", "*", "0.0.0.0/0", "::/0"].includes(value),
    )
  )
    throw new Error("TRUST_PROXY must name trusted proxy addresses or subnets");
  if (production) {
    if (!origins.length) throw new Error("CLIENT_URL is required in production");
    if (storage === "local" && !env.UPLOAD_DIR?.startsWith("/"))
      throw new Error("Production UPLOAD_DIR must be an absolute persistent path");
  }
  return { production, origins, port, authMax, trustProxy, showcaseEnabled, showcaseOnly };
}
function validateStartup(env = process.env) {
  const result = config(env);
  if (!env.MONGO_URL) throw new Error("MONGO_URL is required");
  if (
    !env.JWT_SECRET ||
    env.JWT_SECRET.length < 32 ||
    /replace-with|example|change-me/i.test(env.JWT_SECRET)
  )
    throw new Error("JWT_SECRET must be a random secret of at least 32 characters");
  if (result.production && !result.showcaseOnly) {
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM || /[\r\n]/.test(env.EMAIL_FROM))
      throw new Error("RESEND_API_KEY and EMAIL_FROM are required for account recovery");
    let accountUrl;
    try {
      accountUrl = new URL(env.ACCOUNT_WEB_URL);
    } catch {
      throw new Error("ACCOUNT_WEB_URL is required");
    }
    if (
      accountUrl.protocol !== "https:" ||
      accountUrl.origin !== env.ACCOUNT_WEB_URL ||
      accountUrl.username ||
      accountUrl.password
    )
      throw new Error("ACCOUNT_WEB_URL must be an exact HTTPS origin");
    if (!result.origins.includes(accountUrl.origin))
      throw new Error("ACCOUNT_WEB_URL must be a CLIENT_URL origin");
  }
  if (result.production) {
    if (!env.MARKETPLACE_COUNTRIES)
      throw new Error("MARKETPLACE_COUNTRIES must explicitly enable launch countries");
    if (
      result.showcaseEnabled &&
      !["EG", "DE"].every((code) => env.MARKETPLACE_COUNTRIES.split(",").includes(code))
    )
      throw new Error("Showcase country configuration must enable both EG and DE");
    for (const code of env.MARKETPLACE_COUNTRIES.split(","))
      require("./marketplaceValidation").country(code);
  }
  return result;
}
module.exports = { config, validateStartup };
