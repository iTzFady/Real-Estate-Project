const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const media = import(
  `data:text/javascript;base64,${readFileSync(require("node:path").join(__dirname, "../apps/mobile/utility/mediaUrl.js")).toString("base64")}`
);
test("remote Cloudinary photos retain their HTTPS URL while local photos use the API origin", async () => {
  const { mediaUrl } = await media;
  const previous = process.env.EXPO_PUBLIC_API_URL;
  process.env.EXPO_PUBLIC_API_URL = "https://api.example.com/";
  try {
    const cloud = "https://res.cloudinary.com/test/image/upload/v1/real-estate/photo.png";
    assert.equal(mediaUrl(cloud), cloud);
    assert.equal(
      mediaUrl("/assets/showcase/property.jpg"),
      "https://api.example.com/assets/showcase/property.jpg",
    );
  } finally {
    if (previous === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = previous;
  }
});
test("unsupported URL schemes and malformed image values do not become browser image requests", async () => {
  const { mediaUrl } = await media;
  for (const value of [
    null,
    {},
    "javascript:alert(1)",
    "//untrusted.example/image",
    "https://user:secret@example.com/image",
  ])
    assert.equal(mediaUrl(value), undefined);
});
