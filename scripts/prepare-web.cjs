const fs = require("node:fs/promises");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
async function prepareWeb(directory, revision) {
  if (!/^[a-f0-9]{40}$/.test(revision || ""))
    throw new Error("A full release revision is required");
  const appShell = path.join(directory, "app.html");
  const current = await fs.readFile(path.join(directory, "index.html"), "utf8");
  if (!current.includes('name="real-estate-page"')) await fs.writeFile(appShell, current);
  else await fs.access(appShell);
  const template = path.join(root, "deploy/vercel-placeholder");
  const landing = (await fs.readFile(path.join(template, "index.html"), "utf8")).replace(
    /<a\b[^>]*\bdata-app-link\b[^>]*>/g,
    (tag) => tag.replace('href="#experience"', 'href="/welcome"'),
  );
  await fs.writeFile(path.join(directory, "index.html"), landing);
  await fs.cp(path.join(template, "landing"), path.join(directory, "landing"), { recursive: true });
  await fs.copyFile(path.join(root, "deploy/vercel/web.json"), path.join(directory, "vercel.json"));
  await fs.writeFile(path.join(directory, "release.json"), JSON.stringify({ revision }));
}
if (require.main === module)
  prepareWeb(path.join(root, "apps/mobile/dist"), process.env.DEPLOY_SHA).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
module.exports = { prepareWeb };
