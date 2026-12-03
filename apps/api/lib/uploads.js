const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const multer = require("multer");
const { fail } = require("./validation");
const Asset = require("../models/UploadAsset");
const cloud = require("./cloudinary");
const remote = () => process.env.UPLOAD_STORAGE === "cloudinary";

const root = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, "../uploads"));
const types = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
function signature(buffer, type) {
  if (type === "image/png")
    return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (type === "image/jpeg") return buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
  return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
}
function upload(folder, field) {
  const receive = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: (process.env.VERCEL === "1" ? 3 : 5) * 1024 * 1024,
      files: 1,
      fields: 20,
      fieldSize: 10000,
      parts: 21,
    },
    fileFilter(req, file, cb) {
      if (!types[file.mimetype])
        return cb(Object.assign(new Error("Use a JPEG, PNG or WebP image"), { status: 400 }));
      cb(null, true);
    },
  }).single(field);
  return [
    receive,
    async (req, res, next) => {
      try {
        if (!req.file) return next();
        if (!signature(req.file.buffer, req.file.mimetype))
          fail("Image content does not match its type");
        if (req.user?.showcaseSession && req.file.size > 1024 * 1024)
          fail("Photos in a guest workspace must be at most 1 MiB", 413);
        const scopedFolder = req.user?.showcaseSession
          ? `showcase/${req.user.showcaseSession}`
          : folder;
        const name = `${randomUUID()}.${types[req.file.mimetype]}`;
        if (remote()) {
          const publicId = `real-estate/${scopedFolder}/${name.replace(/\.[^.]+$/, "")}`;
          const reservation = {
            publicId,
            showcaseSession: req.user?.showcaseSession || null,
            pendingUntil: new Date(Date.now() + 60000),
          };
          if (req.user?.showcaseSession) {
            await require("mongoose").connection.transaction(async (session) => {
              await require("../services/showcase").budget(req.user, session, "uploadsUsed", 20);
              await Asset.create([reservation], { session });
            });
          } else await Asset.create(reservation);
          // Keep the reservation if the provider times out: it may still finish the upload.
          req.file.publicPath = await cloud.store(req.file.buffer, req.file.mimetype, publicId);
          req.file.publicId = publicId;
          await Asset.updateOne({ publicId }, { $set: { pendingUntil: null } });
          delete req.file.buffer;
          return next();
        }
        const dir = path.join(root, scopedFolder);
        await fs.mkdir(dir, { recursive: true });
        req.file.path = path.join(dir, name);
        await fs.writeFile(req.file.path, req.file.buffer, { flag: "wx" });
        req.file.publicPath = `uploads/${scopedFolder}/${name}`;
        delete req.file.buffer;
        next();
      } catch (error) {
        next(error);
      }
    },
  ];
}
async function cleanup(file) {
  if (file?.publicId) {
    try {
      await cloud.destroy(file.publicId);
      await Asset.deleteOne({ publicId: file.publicId });
    } catch {
      console.error(JSON.stringify({ event: "upload_cleanup_failed" }));
    }
    return;
  }
  if (!file?.path) return;
  try {
    await fs.unlink(file.path);
  } catch (error) {
    if (error.code !== "ENOENT") console.error("Upload cleanup failed:", error.code);
  }
}
async function cleanupSession(sessionId) {
  // Pending network writes retain their parent until the request settles or its lease expires.
  const assets = await Asset.find({ showcaseSession: sessionId });
  for (const asset of assets) {
    if (asset.pendingUntil && asset.pendingUntil > new Date())
      throw Object.assign(new Error("Photo upload is still finishing. Please try again."), {
        status: 409,
      });
    await cloud.destroy(asset.publicId);
    await Asset.deleteOne({ _id: asset._id });
  }
  if (!remote())
    await fs.rm(path.join(root, "showcase", String(sessionId)), { recursive: true, force: true });
}
async function verifyStorage() {
  if (remote()) {
    cloud.credentials();
    return;
  }
  const probe = path.join(root, `.write-check-${randomUUID()}`);
  try {
    await fs.mkdir(root, { recursive: true });
    await fs.writeFile(probe, "", { flag: "wx" });
    await fs.unlink(probe);
  } catch {
    throw new Error("UPLOAD_DIR must be a writable persistent directory");
  }
}
module.exports = { upload, cleanup, root, verifyStorage, cleanupSession };
