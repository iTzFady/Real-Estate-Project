async function startupStep(stage, operation) {
  try { return await operation(); }
  catch (cause) {
    const error = new Error("Startup check failed");
    error.startupStage = stage;
    // Configuration validation uses field-specific, developer-authored messages, without values.
    if (stage === "configuration") error.startupHint = cause.message;
    if (/^[A-Z0-9_]{1,64}$/.test(String(cause.code || ""))) error.startupCode = String(cause.code);
    throw error;
  }
}
module.exports = { startupStep };
