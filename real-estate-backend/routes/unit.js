const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");
const multer = require("multer");
const fs = require("fs");
const {
  create,
  list,
  get,
  update,
  remove,
  search,
} = require("../controllers/unitController");
const admin = require("../middleware/admin");

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = "uploads/units";
    fs.mkdir(uploadDir, { recursive: true }, (err) => {
      if (err) {
        return cb(err);
      }
      cb(null, uploadDir);
    });
  },
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname),
});

const upload = multer({ storage });

router.post("/create", auth, admin, upload.single("image"), create);
router.get("/list", auth, list);
router.get("/search", auth, search);
router.get("/list/:id", auth, get);
router.post("/update/:id", auth, admin, update);
router.delete("/delete/:id", auth, admin, remove);

module.exports = router;
