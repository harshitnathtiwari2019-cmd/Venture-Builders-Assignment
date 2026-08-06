const mongoose = require("mongoose");

const asyncHandler = require("../utils/asyncHandler");

const getHealth = asyncHandler(async (req, res) => {
  const dbState = mongoose.connection.readyState;
  const dbStatus = ["disconnected", "connected", "connecting", "disconnecting"][dbState] || "unknown";

  res.json({
    success: true,
    data: {
      service: "waygood-study-abroad-api",
      version: "1.0.0",
      timestamp: new Date().toISOString(),
      status: "ok",
      database: dbStatus,
      uptime: Math.floor(process.uptime()),
    },
  });
});

module.exports = {
  getHealth,
};
