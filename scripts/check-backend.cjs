const { validatePublicApiUrl } = require("./release-config.cjs");
async function main() {
  const origin = validatePublicApiUrl(process.env.EXPO_PUBLIC_API_URL);
  const response = await fetch(`${origin}/health`, {
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  });
  const body = await response.json();
  if (!response.ok || body.status !== "ok")
    throw new Error("Backend readiness check failed");
  if (process.env.APP_RELEASE_MODE === "accounts" && body.features?.permanentAccounts !== true)
    throw new Error("The selected API is not configured for permanent accounts");
  console.log("Backend readiness check passed");
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
