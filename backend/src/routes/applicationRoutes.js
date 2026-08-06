const express = require("express");

const {
  createApplication,
  getApplication,
  listApplications,
  updateApplicationStatus,
  withdrawApplication,
} = require("../controllers/applicationController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// All application routes require authentication
router.use(requireAuth);

router.get("/", listApplications);
router.post("/", createApplication);
router.get("/:id", getApplication);
router.patch("/:id/status", updateApplicationStatus);
router.delete("/:id", withdrawApplication);

module.exports = router;
