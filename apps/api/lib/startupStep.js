async function startupStep(stage, operation) {
  try {
    return await operation();
  } catch (cause) {
    const error = new Error("Startup check failed");
    error.startupStage = stage;
    // Configuration validation uses field-specific, developer-authored messages, without values.
    if (stage === "configuration") error.startupHint = cause.message;
    const failures = [cause, cause.cause, cause.reason?.error];
    if (cause.reason?.servers instanceof Map)
      for (const server of cause.reason.servers.values())
        failures.push(server.error, server.error?.cause);
    const codes = failures
      .filter(Boolean)
      .map((failure) => failure.code || failure.name)
      .filter(
        (code) => code !== undefined && code !== null && /^[A-Za-z0-9_]{1,64}$/.test(String(code)),
      )
      .map(String);
    error.startupCode = [...new Set(codes)].slice(0, 4).join(",");
    throw error;
  }
}
module.exports = { startupStep };
