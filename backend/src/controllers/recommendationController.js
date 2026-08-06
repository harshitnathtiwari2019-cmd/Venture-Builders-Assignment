const asyncHandler = require("../utils/asyncHandler");
const { buildProgramRecommendations } = require("../services/recommendationService");

/**
 * GET /api/recommendations/me
 * GET /api/recommendations/:studentId
 * Return scored program recommendations for the given student.
 */
const getRecommendations = asyncHandler(async (req, res) => {
  // Support /me shorthand for the authenticated user's own recommendations
  const studentId =
    req.params.studentId === undefined || req.params.studentId === "me"
      ? req.user._id.toString()
      : req.params.studentId;

  const payload = await buildProgramRecommendations(studentId);

  res.json({
    success: true,
    ...payload,
  });
});

module.exports = {
  getRecommendations,
};
