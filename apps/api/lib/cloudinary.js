// Server-side REST calls only: never expose these credentials or accept a client-supplied public ID.
function credentials(env = process.env) {
  const cloud = env.CLOUDINARY_CLOUD_NAME;
  if (
    !/^[a-zA-Z0-9_-]+$/.test(cloud || "") ||
    !/^\d+$/.test(env.CLOUDINARY_API_KEY || "") ||
    !env.CLOUDINARY_API_SECRET
  )
    throw new Error(
      "Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET",
    );
  return {
    cloud,
    authorization: `Basic ${Buffer.from(`${env.CLOUDINARY_API_KEY}:${env.CLOUDINARY_API_SECRET}`).toString("base64")}`,
  };
}
async function call(operation, body, options = {}) {
  const { cloud, authorization } = credentials(options.env);
  try {
    const response = await (options.fetch || global.fetch)(
      `https://api.cloudinary.com/v1_1/${cloud}/image/${operation}`,
      {
        method: "POST",
        headers: { Authorization: authorization },
        body,
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok) throw new Error("provider failure");
    return await response.json();
  } catch {
    throw Object.assign(new Error("Image storage is unavailable. Please try again."), {
      status: 502,
    });
  }
}
async function store(buffer, type, publicId, options = {}) {
  const body = new FormData();
  body.set("file", new Blob([buffer], { type }), "image");
  body.set("public_id", publicId);
  body.set("overwrite", "false");
  const result = await call("upload", body, options);
  const { cloud } = credentials(options.env);
  let url;
  try {
    url = new URL(result.secure_url);
  } catch {
    /* validated below */
  }
  if (
    result.public_id !== publicId ||
    !url ||
    url.origin !== "https://res.cloudinary.com" ||
    !url.pathname.startsWith(`/${cloud}/image/upload/`) ||
    url.username ||
    url.password
  )
    throw Object.assign(new Error("Image storage returned an invalid image"), { status: 502 });
  return url.href;
}
async function destroy(publicId, options = {}) {
  const body = new URLSearchParams({ public_id: publicId, invalidate: "true" });
  const result = await call("destroy", body, options);
  if (!["ok", "not found"].includes(result.result))
    throw Object.assign(new Error("Image cleanup is unavailable"), { status: 502 });
}
module.exports = { credentials, store, destroy };
