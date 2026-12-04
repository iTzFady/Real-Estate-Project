// Isolated browser fixture server. No production URI, credentials or provider API is used.
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const mongoose = require("mongoose");
const { randomBytes } = require("node:crypto");
const { spawn } = require("node:child_process");
const http = require("node:http");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const output = path.join(root, "artifacts/e2e-web");
let mongo,
  api,
  web,
  uploads,
  exporter,
  stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  if (exporter) exporter.kill("SIGTERM");
  if (web) await new Promise((resolve) => web.close(resolve));
  if (api) await new Promise((resolve) => api.close(resolve));
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
  if (uploads) await fs.rm(uploads, { recursive: true, force: true });
}
async function start() {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = randomBytes(48).toString("hex");
  process.env.CLIENT_URL = "http://127.0.0.1:4173";
  process.env.SHOWCASE_ENABLED = "true";
  process.env.SHOWCASE_ONLY = "true";
  process.env.MARKETPLACE_COUNTRIES = "EG,DE";
  uploads = await fs.mkdtemp(path.join(os.tmpdir(), "real-estate-browser-"));
  process.env.UPLOAD_DIR = uploads;
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri(), { dbName: "app_browser_fixture" });
  const app = require("../apps/api/app");
  for (const model of Object.values(mongoose.models)) await model.init();
  api = app.listen(39021, "127.0.0.1");
  const cli = require.resolve("expo/bin/cli");
  await new Promise((resolve, reject) => {
    exporter = spawn(
      process.execPath,
      [cli, "export", "--platform", "web", "--output-dir", output],
      {
        cwd: path.join(root, "apps/mobile"),
        stdio: "inherit",
        env: {
          ...process.env,
          NODE_ENV: "production",
          APP_VARIANT: "development",
          CI: "1",
          EXPO_PUBLIC_DEMO_MODE: "false",
          EXPO_PUBLIC_WEB_API_PROXY: "true",
          EXPO_PUBLIC_SHOWCASE_MODE: "true",
          EXPO_PUBLIC_API_URL: "http://127.0.0.1:39021",
        },
      },
    );
    exporter.once("error", reject);
    exporter.once("exit", (code) => {
      exporter = null;
      code === 0 ? resolve() : reject(new Error("Browser fixture web export failed"));
    });
  });
  await require("../scripts/prepare-web.cjs").prepareWeb(output, "e".repeat(40));
  web = http
    .createServer(async (req, res) => {
      try {
        const name = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
        if(name.startsWith('/api/')) {
          const upstream=http.request({hostname:'127.0.0.1',port:39021,path:req.url,method:req.method,headers:{...req.headers,host:'127.0.0.1:39021'}},response=>{
            res.writeHead(response.statusCode,response.headers);response.pipe(res);
          });
          upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end()});
          req.pipe(upstream);return;
        }
        let file = path.resolve(output, `.${name}`);
        if (file !== output && !file.startsWith(output + path.sep)) {
          res.writeHead(400).end();
          return;
        }
        try {
          if ((await fs.stat(file)).isDirectory()) file = path.join(file, "index.html");
        } catch {
          file = path.join(output, "app.html");
        }
        const data = await fs.readFile(file);
        res.setHeader(
          "Content-Type",
          {
            ".html": "text/html",
            ".js": "text/javascript",
            ".css": "text/css",
            ".jpg": "image/jpeg",
            ".png": "image/png",
            ".ttf": "font/ttf",
            ".ico": "image/x-icon",
            ".svg": "image/svg+xml",
            ".woff2": "font/woff2",
          }[path.extname(file)] || "application/octet-stream",
        );
        res.end(data);
      } catch {
        res.writeHead(404).end();
      }
    })
    .listen(4173, "127.0.0.1");
  console.log("Isolated application browser fixture ready");
}
process.once("SIGINT", () => void stop());
process.once("SIGTERM", () => void stop());
start().catch(async () => {
  console.error("Isolated browser fixture failed to start");
  process.exitCode = 1;
  await stop();
});
