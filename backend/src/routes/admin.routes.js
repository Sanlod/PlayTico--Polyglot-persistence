const express = require("express");
const { requireAuth, requireAdmin } = require("../middleware/auth.middleware");
const userRoutes = require("./admin/users.routes");
const activityRoutes = require("./admin/activities.routes");
const auditRoutes = require("./admin/audit.routes");

const router = express.Router();

router.use(requireAuth, requireAdmin);
router.use("/users", userRoutes);
router.use("/activities", activityRoutes);
router.use("/audit", auditRoutes);

module.exports = router;
