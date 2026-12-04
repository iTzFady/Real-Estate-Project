const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { prepareWeb } = require("./prepare-web.cjs");
test("web delivery keeps the landing at root and Expo routes in a separate app shell", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "real-estate-web-"));
  try {
    const app =
      '<!doctype html><title>Expo application</title><script src="/_expo/app.js"></script>';
    await fs.writeFile(path.join(directory, "index.html"), app);
    await prepareWeb(directory, "a".repeat(40));
    const landing = await fs.readFile(path.join(directory, "index.html"), "utf8");
    assert.match(landing, /Find a place/);
    assert.doesNotMatch(landing, /href="#experience"\s+data-app-link/);
    assert.match(landing, /href="\/app"\s+data-app-link/);
    assert.equal(await fs.readFile(path.join(directory, "app.html"), "utf8"), app);
    assert.ok((await fs.stat(path.join(directory, "landing/assets/manrope-latin.woff2"))).size > 0);
    const config = JSON.parse(await fs.readFile(path.join(directory, "vercel.json")));
    assert.deepEqual(config.rewrites, [
      { source: "/", destination: "/index.html" },
      { source: "/(.*)", destination: "/app.html" },
    ]);
    assert.equal(
      JSON.parse(await fs.readFile(path.join(directory, "release.json"))).revision,
      "a".repeat(40),
    );
    await prepareWeb(directory, "b".repeat(40));
    assert.equal(await fs.readFile(path.join(directory, "app.html"), "utf8"), app);
    const nextApp = app.replace("Expo application", "Updated application");
    await fs.writeFile(path.join(directory, "index.html"), nextApp);
    await prepareWeb(directory, "c".repeat(40));
    assert.equal(await fs.readFile(path.join(directory, "app.html"), "utf8"), nextApp);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
test("production web requests use a validated same-origin API proxy", async()=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),"real-estate-proxy-"));
 try {
  await fs.writeFile(path.join(directory,"index.html"),"<html>app</html>");
  await prepareWeb(directory,"d".repeat(40),"https://api.example.com");
  const config=JSON.parse(await fs.readFile(path.join(directory,"vercel.json")));
  assert.deepEqual(config.rewrites[0],{source:"/api/:path*",destination:"https://api.example.com/api/:path*"});
  await assert.rejects(prepareWeb(directory,"d".repeat(40),"https://user:secret@api.example.com"));
 }finally{await fs.rm(directory,{recursive:true,force:true})}
});
