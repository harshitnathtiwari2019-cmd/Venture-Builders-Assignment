const Application = require("../models/Application");
const Program = require("../models/Program");
const University = require("../models/University");
const { validStatusTransitions } = require("../config/constants");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");

/**
 * GET /api/applications
 * List applications. Students see only their own; counselors see all.
 */
const listApplications = asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 10 } = req.query;
  const filters = {};

  // Students only see their own applications
  if (req.user.role === "student") {
    filters.student = req.user._id;
  } else if (req.query.studentId) {
    // Counselors can filter by a specific student
    filters.student = req.query.studentId;
  }

  if (status) {
    filters.status = status;
  }

  const pageNumber = Math.max(Number(page), 1);
  const pageSize = Math.min(Math.max(Number(limit), 1), 50);

  const [applications, total] = await Promise.all([
    Application.find(filters)
      .populate("student", "fullName email role")
      .populate("program", "title degreeLevel tuitionFeeUsd field")
      .populate("university", "name country city qsRanking")
      .sort({ createdAt: -1 })
      .skip((pageNumber - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    Application.countDocuments(filters),
  ]);

  res.json({
    success: true,
    data: applications,
    meta: {
      page: pageNumber,
      limit: pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  });
});

/**
 * GET /api/applications/:id
 * Get a single application by ID.
 */
const getApplication = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id)
    .populate("student", "fullName email role")
    .populate("program", "title degreeLevel tuitionFeeUsd field intakes minimumIelts")
    .populate("university", "name country city qsRanking websiteUrl")
    .lean();

  if (!application) {
    throw new HttpError(404, "Application not found.");
  }

  // Students can only view their own application
  if (
    req.user.role === "student" &&
    application.student._id.toString() !== req.user._id.toString()
  ) {
    throw new HttpError(403, "You are not authorised to view this application.");
  }

  res.json({
    success: true,
    data: application,
  });
});

/**
 * POST /api/applications
 * Apply to a program. Prevents duplicate applications.
 */
const createApplication = asyncHandler(async (req, res) => {
  const { programId, intake } = req.body;

  if (!programId || !intake) {
    throw new HttpError(400, "programId and intake are required.");
  }

  const program = await Program.findById(programId).lean();
  if (!program) {
    throw new HttpError(404, "Program not found.");
  }

  if (!program.intakes.includes(intake)) {
    throw new HttpError(
      400,
      `Intake '${intake}' is not available for this program. Available intakes: ${program.intakes.join(", ")}.`
    );
  }

  // Prevent duplicate applications (same student + program + intake)
  const duplicate = await Application.findOne({
    student: req.user._id,
    program: programId,
    intake,
  });

  if (duplicate) {
    throw new HttpError(
      409,
      "You have already applied to this program for the selected intake."
    );
  }

  const university = await University.findById(program.university).lean();
  if (!university) {
    throw new HttpError(404, "Associated university not found.");
  }

  const application = await Application.create({
    student: req.user._id,
    program: programId,
    university: program.university,
    destinationCountry: program.country,
    intake,
    status: "draft",
    timeline: [{ status: "draft", note: "Application created." }],
  });

  await application.populate([
    { path: "program", select: "title degreeLevel tuitionFeeUsd field" },
    { path: "university", select: "name country city" },
  ]);

  res.status(201).json({
    success: true,
    data: application,
  });
});

/**
 * PATCH /api/applications/:id/status
 * Transition an application status with validation.
 * Valid flow: draft → submitted → under-review → offer-received → visa-processing → enrolled
 *             Any status → rejected
 */
const updateApplicationStatus = asyncHandler(async (req, res) => {
  const { status, note } = req.body;

  if (!status) {
    throw new HttpError(400, "New status is required.");
  }

  const application = await Application.findById(req.params.id);
  if (!application) {
    throw new HttpError(404, "Application not found.");
  }

  // Students can only update their own application
  if (
    req.user.role === "student" &&
    application.student.toString() !== req.user._id.toString()
  ) {
    throw new HttpError(403, "You are not authorised to update this application.");
  }

  const currentStatus = application.status;
  const allowedNextStatuses = validStatusTransitions[currentStatus] || [];

  if (!allowedNextStatuses.includes(status)) {
    throw new HttpError(
      422,
      `Cannot transition from '${currentStatus}' to '${status}'. Allowed transitions: [${allowedNextStatuses.join(", ") || "none"}].`
    );
  }

  application.status = status;
  application.timeline.push({
    status,
    note: note || `Status changed to ${status}.`,
    changedAt: new Date(),
  });

  await application.save();

  res.json({
    success: true,
    data: application,
  });
});

/**
 * DELETE /api/applications/:id
 * Withdraw (delete) an application — only allowed while in draft status.
 */
const withdrawApplication = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id);

  if (!application) {
    throw new HttpError(404, "Application not found.");
  }

  if (
    req.user.role === "student" &&
    application.student.toString() !== req.user._id.toString()
  ) {
    throw new HttpError(403, "You are not authorised to withdraw this application.");
  }

  if (application.status !== "draft") {
    throw new HttpError(
      422,
      "Only draft applications can be withdrawn. Contact your counselor to cancel a submitted application."
    );
  }

  await application.deleteOne();

  res.json({
    success: true,
    message: "Application withdrawn successfully.",
  });
});

module.exports = {
  createApplication,
  getApplication,
  listApplications,
  updateApplicationStatus,
  withdrawApplication,
};
