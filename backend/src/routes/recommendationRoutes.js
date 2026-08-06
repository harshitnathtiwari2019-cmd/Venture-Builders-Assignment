const express = require("express");

const { getRecommendations } = require("../controllers/recommendationController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// Protected: only authenticated users can fetch recommendations
router.get("/me", requireAuth, getRecommendations);
router.get("/:studentId", requireAuth, getRecommendations);

module.exports = router;
