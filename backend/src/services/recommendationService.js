const mongoose = require("mongoose");

const Program = require("../models/Program");
const Student = require("../models/Student");
const HttpError = require("../utils/httpError");

/**
 * Build program recommendations for a student using MongoDB Aggregation.
 *
 * Scoring logic (max 100 points):
 *   35 pts — country match (student.targetCountries includes program.country)
 *   30 pts — field match (program.field matches any of student.interestedFields, case-insensitive)
 *   20 pts — within budget (tuitionFeeUsd <= student.maxBudgetUsd)
 *   10 pts — preferred intake available
 *    5 pts — IELTS score meets program minimum
 *
 * Programs scoring 0 are excluded. Results capped at 10.
 */
async function buildProgramRecommendations(studentId) {
  if (!mongoose.Types.ObjectId.isValid(studentId)) {
    throw new HttpError(400, "Invalid studentId format.");
  }

  const student = await Student.findById(studentId).lean();
  if (!student) {
    throw new HttpError(404, "Student not found.");
  }

  const studentIelts = student.englishTest?.score || 0;
  const maxBudget = student.maxBudgetUsd || 0;
  const targetCountries = student.targetCountries || [];
  const interestedFields = student.interestedFields || [];
  const preferredIntake = student.preferredIntake || "";

  // Lowercase the interested fields for case-insensitive comparison in aggregation
  const interestedFieldsLower = interestedFields.map((f) => f.toLowerCase());

  const recommendations = await Program.aggregate([
    // Stage 1: Pre-filter to candidate programs in target countries (uses compound index)
    {
      $match:
        targetCountries.length > 0
          ? { country: { $in: targetCountries } }
          : {},
    },

    // Stage 2: Compute per-criterion scores
    {
      $addFields: {
        countryScore: {
          $cond: [{ $in: ["$country", targetCountries] }, 35, 0],
        },
        // Field match: lowercase the program field and check if any student field is a substring
        fieldScore: {
          $cond: [
            {
              $gt: [
                {
                  $size: {
                    $filter: {
                      input: interestedFieldsLower,
                      as: "sf",
                      cond: {
                        $gte: [
                          {
                            $indexOfCP: [
                              { $toLower: "$field" },
                              "$$sf",
                            ],
                          },
                          0,
                        ],
                      },
                    },
                  },
                },
                0,
              ],
            },
            30,
            0,
          ],
        },
        budgetScore: {
          $cond: [
            { $and: [{ $gt: [maxBudget, 0] }, { $lte: ["$tuitionFeeUsd", maxBudget] }] },
            20,
            0,
          ],
        },
        intakeScore: {
          $cond: [
            {
              $and: [
                { $gt: [{ $strLenCP: preferredIntake }, 0] },
                { $in: [preferredIntake, "$intakes"] },
              ],
            },
            10,
            0,
          ],
        },
        ieltsScore: {
          $cond: [{ $gte: [studentIelts, "$minimumIelts"] }, 5, 0],
        },
      },
    },

    // Stage 3: Total score
    {
      $addFields: {
        matchScore: {
          $add: ["$countryScore", "$fieldScore", "$budgetScore", "$intakeScore", "$ieltsScore"],
        },
      },
    },

    // Stage 4: Exclude zero-score programs
    { $match: { matchScore: { $gt: 0 } } },

    // Stage 5: Sort by score desc, then by tuition asc as tiebreaker
    { $sort: { matchScore: -1, tuitionFeeUsd: 1 } },

    // Stage 6: Top 10
    { $limit: 10 },

    // Stage 7: Enrich with university details
    {
      $lookup: {
        from: "universities",
        localField: "university",
        foreignField: "_id",
        as: "universityDetails",
      },
    },
    {
      $unwind: { path: "$universityDetails", preserveNullAndEmptyArrays: true },
    },

    // Stage 8: Shape output
    {
      $project: {
        _id: 1,
        title: 1,
        field: 1,
        degreeLevel: 1,
        tuitionFeeUsd: 1,
        intakes: 1,
        durationMonths: 1,
        minimumIelts: 1,
        scholarshipAvailable: 1,
        stem: 1,
        country: 1,
        city: 1,
        universityName: 1,
        matchScore: 1,
        scoreBreakdown: {
          country: "$countryScore",
          field: "$fieldScore",
          budget: "$budgetScore",
          intake: "$intakeScore",
          ielts: "$ieltsScore",
        },
        university: {
          _id: "$universityDetails._id",
          name: "$universityDetails.name",
          qsRanking: "$universityDetails.qsRanking",
          scholarshipAvailable: "$universityDetails.scholarshipAvailable",
          websiteUrl: "$universityDetails.websiteUrl",
        },
      },
    },
  ]);

  return {
    data: {
      student: {
        id: student._id,
        fullName: student.fullName,
        targetCountries,
        interestedFields,
        preferredIntake,
        maxBudgetUsd: maxBudget,
        ieltsScore: studentIelts,
      },
      recommendations,
      totalMatches: recommendations.length,
    },
    meta: {
      scoringCriteria: {
        countryMatch: "35 pts",
        fieldMatch: "30 pts",
        withinBudget: "20 pts",
        preferredIntake: "10 pts",
        ieltsRequirement: "5 pts",
      },
      implementedWith: "mongodb-aggregation-pipeline",
    },
  };
}

module.exports = {
  buildProgramRecommendations,
};
