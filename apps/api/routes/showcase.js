const router = require("express").Router();
const auth = require("../middleware/auth");
const service = require("../services/showcase");
router.post("/sessions", async (req, res) =>
  res.status(201).json(await require("../services/browserSession").response(req, res, await service.create(req.ip, req.body))),
);
router.get("/session", auth, async (req, res) => res.json(await service.current(req.user)));
router.post("/role", auth, async (req, res) =>
  res.json(await require("../services/browserSession").response(req, res, await service.switchRole(req.user, req.body), {reuse:true})),
);
router.delete("/session", auth, async (req, res) => {
  await service.end(req.user);
  await require("../services/browserSession").clear(req,res);
  res.sendStatus(204);
});
module.exports = router;
