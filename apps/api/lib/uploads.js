const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const multer = require("multer");
const { fail } = require("./validation");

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
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 20, fieldSize: 10000, parts: 21 },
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
  if (!file?.path) return;
  try {
    await fs.unlink(file.path);
  } catch (error) {
    if (error.code !== "ENOENT") console.error("Upload cleanup failed:", error.code);
  }
}
async function verifyStorage() {
  const probe = path.join(root, `.write-check-${randomUUID()}`);
  try {
    await fs.mkdir(root, { recursive: true });
    await fs.writeFile(probe, "", { flag: "wx" });
    await fs.unlink(probe);
  } catch {
    throw new Error("UPLOAD_DIR must be a writable persistent directory");
  }
}
module.exports = { upload, cleanup, root, verifyStorage };
