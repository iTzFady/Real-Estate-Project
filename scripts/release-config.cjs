function validatePublicApiUrl(raw) {
  if (!raw) throw new Error("EXPO_PUBLIC_API_URL must be set to the deployed HTTPS API origin");
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("EXPO_PUBLIC_API_URL is invalid");
  }
  const host = url.hostname.toLowerCase();
  const local =
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    /^\d+\.\d+\.\d+\.\d+$/.test(host) ||
    host.includes(":");
  if (
    url.protocol !== "https:" ||
    local ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  ) {
    throw new Error(
      "Release API URL must be an HTTPS DNS origin, without credentials, paths or query parameters",
    );
  }
  return url.origin;
}
if (require.main === module) {
  try {
    validatePublicApiUrl(process.env.EXPO_PUBLIC_API_URL);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { validatePublicApiUrl };
