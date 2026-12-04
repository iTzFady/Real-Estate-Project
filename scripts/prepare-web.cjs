const fs = require("node:fs/promises");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
async function prepareWeb(directory, revision, apiOrigin) {
  if (!/^[a-f0-9]{40}$/.test(revision || ""))
    throw new Error("A full release revision is required");
  const appShell = path.join(directory, "app.html");
  const current = await fs.readFile(path.join(directory, "index.html"), "utf8");
  if (!current.includes('name="real-estate-page"')) await fs.writeFile(appShell, current);
  else await fs.access(appShell);
  const shell = await fs.readFile(appShell, "utf8");
  if (shell.includes('id="root"') && !shell.includes('id="app-bootstrap-recovery"')) {
    const recovery = await fs.readFile(path.join(root,"deploy/vercel/app-bootstrap.html"),"utf8");
    await fs.writeFile(appShell, shell.replace('</body>', recovery+'\n</body>'));
  }
  const template = path.join(root, "deploy/vercel-placeholder");
  const landing = (await fs.readFile(path.join(template, "index.html"), "utf8")).replace(
    /<a\b[^>]*\bdata-app-link\b[^>]*>/g,
    (tag) => tag.replace(/href="[^"]*"/, 'href="/app"'),
  );
  await fs.writeFile(path.join(directory, "index.html"), landing);
  await fs.cp(path.join(template, "landing"), path.join(directory, "landing"), { recursive: true });
  const config = JSON.parse(await fs.readFile(path.join(root,"deploy/vercel/web.json"),"utf8"));
  if (apiOrigin) {
    const origin = require('./release-config.cjs').validatePublicApiUrl(apiOrigin);
    config.rewrites.unshift({source:'/api/:path*',destination:`${origin}/api/:path*`});
    config.headers.push({source:'/api/:path*',headers:[{key:'Cache-Control',value:'no-store'}]});
  }
  await fs.writeFile(path.join(directory,"vercel.json"),JSON.stringify(config,null,2)+'\n');
  await fs.writeFile(path.join(directory, "release.json"), JSON.stringify({ revision }));
}
if (require.main === module)
  prepareWeb(path.join(root, "apps/mobile/dist"), process.env.DEPLOY_SHA, process.env.EXPO_PUBLIC_API_URL).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
module.exports = { prepareWeb };
