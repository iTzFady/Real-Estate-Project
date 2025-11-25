const express = require("express");
const router = express.Router();
const multer = require("multer");
const fs = require("fs");
const {
  create,
  list,
  get,
  update,
  remove,
} = require("../controllers/developerController");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = "uploads/developers";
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

router.post("/create", auth, admin, upload.single("logo"), create);
router.get("/list", auth, list);
router.delete("/delete/:id", auth, admin, remove);
router.get("/list/:id", auth, get);
router.post("/update/:id", auth, admin, update);
module.exports = router;
