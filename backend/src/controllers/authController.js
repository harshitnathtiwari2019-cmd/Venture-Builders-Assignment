const jwt = require("jsonwebtoken");

const env = require("../config/env");
const Student = require("../models/Student");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");

/**
 * POST /api/auth/register
 * Create a new student account.
 */
const register = asyncHandler(async (req, res) => {
  const {
    fullName,
    email,
    password,
    role,
    targetCountries,
    interestedFields,
    preferredIntake,
    maxBudgetUsd,
    englishTest,
  } = req.body;

  if (!fullName || !email || !password) {
    throw new HttpError(400, "fullName, email, and password are required.");
  }

  if (password.length < 8) {
    throw new HttpError(400, "Password must be at least 8 characters.");
  }

  const existing = await Student.findOne({ email: email.toLowerCase().trim() });
  if (existing) {
    throw new HttpError(409, "An account with that email already exists.");
  }

  const student = await Student.create({
    fullName,
    email,
    password,
    role: role || "student",
    targetCountries: targetCountries || [],
    interestedFields: interestedFields || [],
    preferredIntake: preferredIntake || "",
    maxBudgetUsd: maxBudgetUsd || 0,
    englishTest: englishTest || { exam: "IELTS", score: 0 },
    profileComplete: !!(targetCountries?.length && interestedFields?.length && maxBudgetUsd),
  });

  const token = jwt.sign({ sub: student._id }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

  res.status(201).json({
    success: true,
    data: {
      token,
      user: {
        id: student._id,
        fullName: student.fullName,
        email: student.email,
        role: student.role,
        profileComplete: student.profileComplete,
      },
    },
  });
});

/**
 * POST /api/auth/login
 * Authenticate a student and return a JWT.
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new HttpError(400, "email and password are required.");
  }

  const student = await Student.findOne({ email: email.toLowerCase().trim() });

  if (!student) {
    throw new HttpError(401, "Invalid email or password.");
  }

  const passwordMatch = await student.comparePassword(password);
  if (!passwordMatch) {
    throw new HttpError(401, "Invalid email or password.");
  }

  const token = jwt.sign({ sub: student._id }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

  res.json({
    success: true,
    data: {
      token,
      user: {
        id: student._id,
        fullName: student.fullName,
        email: student.email,
        role: student.role,
        profileComplete: student.profileComplete,
      },
    },
  });
});

/**
 * GET /api/auth/me
 * Return the authenticated user's profile.
 */
const me = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: req.user,
  });
});

/**
 * PUT /api/auth/profile
 * Update the authenticated user's profile preferences.
 */
const updateProfile = asyncHandler(async (req, res) => {
  const allowedFields = [
    "fullName",
    "targetCountries",
    "interestedFields",
    "preferredIntake",
    "maxBudgetUsd",
    "englishTest",
  ];

  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  // Determine if profile is now complete
  const merged = { ...req.user.toObject(), ...updates };
  updates.profileComplete = !!(
    merged.targetCountries?.length &&
    merged.interestedFields?.length &&
    merged.maxBudgetUsd > 0
  );

  const updated = await Student.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { new: true, runValidators: true }
  ).select("-password");

  res.json({
    success: true,
    data: updated,
  });
});

module.exports = {
  login,
  me,
  register,
  updateProfile,
};
