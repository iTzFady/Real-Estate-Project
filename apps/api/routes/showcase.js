const router = require("express").Router();
const auth = require("../middleware/auth");
const service = require("../services/showcase");
router.post("/sessions", async (req, res) =>
  res.status(201).json(await service.create(req.ip, req.body)),
);
router.get("/session", auth, async (req, res) => res.json(await service.current(req.user)));
router.post("/role", auth, async (req, res) =>
  res.json(await service.switchRole(req.user, req.body)),
);
router.delete("/session", auth, async (req, res) => {
  await service.end(req.user);
  res.sendStatus(204);
});
module.exports = router;
