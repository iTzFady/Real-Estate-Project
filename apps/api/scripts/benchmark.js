const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { performance } = require("node:perf_hooks");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const User = require("../models/User");
const Developer = require("../models/Developer");
const Zone = require("../models/Zone");
const Project = require("../models/Project");
const Unit = require("../models/Unit");

const objectId = (n) => new mongoose.Types.ObjectId(n.toString(16).padStart(24, "0"));
const description = "Synthetic catalog data for a repeatable local payload benchmark. ".repeat(12);

// Shared with performance tests. Call only inside their disposable database.
async function seedFixture({ projectCount = 10, unitsPerProject = 30 } = {}) {
  const user = await User.create({
    _id: objectId(1),
    name: "Benchmark reader",
    email: "benchmark@example.com",
    password: "unused-test-only-hash",
    role: "user",
  });
  const developer = await Developer.create({
    _id: objectId(2),
    name: "Benchmark developer",
    description,
    logo: "uploads/developers/example.png",
  });
  const zone = await Zone.create({
    _id: objectId(3),
    name: "Benchmark zone",
    description,
    image: "uploads/zones/example.png",
    city: "Synthetic city",
    region: "Synthetic region",
  });
  const projects = await Project.insertMany(
    Array.from({ length: projectCount }, (_, index) => ({
      _id: objectId(100 + index),
      name: `Project ${String(index + 1).padStart(2, "0")}`,
      description,
      image: "uploads/projects/example.png",
      developer: developer._id,
      zone: zone._id,
    })),
  );
  await Unit.insertMany(
    projects.flatMap((project, projectIndex) =>
      Array.from({ length: unitsPerProject }, (_, index) => ({
        _id: objectId(1000 + projectIndex * unitsPerProject + index),
        title: `Unit ${projectIndex + 1}-${String(index + 1).padStart(2, "0")}`,
        description,
        project: project._id,
        developer: developer._id,
        zone: zone._id,
        price: 1000000 + index * 10000,
        currency: "USD",
        image: "uploads/units/example.png",
        location: { type: "Point", coordinates: [31 + index * 0.0001, 30] },
      })),
    ),
  );
  return { user, developer, zone, projects };
}

async function measure(app, token, endpoint) {
  const get = () => request(app).get(endpoint).set("Authorization", `Bearer ${token}`).expect(200);
  await get(); // Warm up route, connection, query plans and serialization.
  const samples = [];
  let bytes;
  for (let index = 0; index < 5; index += 1) {
    const start = performance.now();
    const response = await get();
    samples.push(Number((performance.now() - start).toFixed(3)));
    const length = Buffer.byteLength(response.text);
    if (bytes !== undefined && bytes !== length)
      throw new Error(`Payload changed during benchmark for ${endpoint}`);
    bytes = length;
  }
  const sorted = [...samples].sort((a, b) => a - b);
  return { endpoint, bytes, medianMs: sorted[Math.floor(sorted.length / 2)], samplesMs: samples };
}

async function main() {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = "isolated-performance-benchmark-only";
  const uploads = await fs.mkdtemp(path.join(os.tmpdir(), "real-estate-benchmark-"));
  process.env.UPLOAD_DIR = uploads;
  let mongo;
  try {
    // Never reads MONGO_URL and never touches a developer or production database.
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
    await mongoose.connect(mongo.getUri(), { dbName: "isolated_benchmark" });
    await Promise.all([User, Developer, Zone, Project, Unit].map((model) => model.init()));
    const fixture = await seedFixture();
    const token = jwt.sign({ id: fixture.user.id }, process.env.JWT_SECRET);
    const app = require("../app");
    const endpoints = ["/api/project/list", "/api/developer/list"];
    if (process.argv.includes("--summary"))
      endpoints.push("/api/project/list?summary=1", "/api/developer/list?summary=1");
    const results = [];
    for (const endpoint of endpoints) results.push(await measure(app, token, endpoint));
    const report = {
      recordedAt: new Date().toISOString(),
      node: process.version,
      fixture: {
        developers: 1,
        projects: 10,
        unitsPerProject: 30,
        units: 300,
        descriptionCharacters: description.length,
      },
      method:
        "Disposable MongoDB replica set; localhost HTTP with authentication; one warmup and five measured requests per endpoint. Timings describe this machine only; byte counts are the stable comparison.",
      results,
    };
    const outputIndex = process.argv.indexOf("--output");
    if (outputIndex !== -1) {
      const target = process.argv[outputIndex + 1];
      if (!target || target.startsWith("--")) throw new Error("--output requires a file path");
      await fs.mkdir(path.dirname(path.resolve(target)), { recursive: true });
      await fs.writeFile(target, `${JSON.stringify(report, null, 2)}\n`);
    }
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } finally {
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
    await fs.rm(uploads, { recursive: true, force: true });
  }
}

if (require.main === module)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
module.exports = { seedFixture, measure };
