const { validatePublicApiUrl } = require("./release-config.cjs");
async function main() {
  const origin = validatePublicApiUrl(process.env.EXPO_PUBLIC_API_URL);
  const response = await fetch(`${origin}/health`, {
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  });
  if (!response.ok || (await response.json()).status !== "ok")
    throw new Error("Backend readiness check failed");
  console.log("Backend readiness check passed");
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
