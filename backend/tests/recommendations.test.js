const request = require("supertest");
const app = require("../src/app");
const University = require("../src/models/University");
const Program = require("../src/models/Program");
const { connect, disconnect, clearDatabase } = require("./helpers/db");

beforeAll(async () => {
  await connect();
});

afterAll(async () => {
  await disconnect();
});

afterEach(async () => {
  await clearDatabase();
});

async function seedProgramData() {
  const university = await University.create({
    name: "Test University",
    country: "Canada",
    city: "Toronto",
    partnerType: "direct",
    popularScore: 90,
  });

  await Program.insertMany([
    {
      university: university._id,
      universityName: "Test University",
      country: "Canada",
      city: "Toronto",
      title: "MSc Computer Science",
      field: "Computer Science",
      degreeLevel: "master",
      tuitionFeeUsd: 20000,
      intakes: ["September"],
      minimumIelts: 6.5,
    },
    {
      university: university._id,
      universityName: "Test University",
      country: "Canada",
      city: "Toronto",
      title: "MSc Data Science",
      field: "Data Science",
      degreeLevel: "master",
      tuitionFeeUsd: 18000,
      intakes: ["January"],
      minimumIelts: 6,
    },
  ]);
}

describe("GET /api/recommendations/me", () => {
  let token;
  let studentId;

  beforeEach(async () => {
    await seedProgramData();

    const res = await request(app).post("/api/auth/register").send({
      fullName: "Rec Test Student",
      email: "rec@test.com",
      password: "Password123",
      targetCountries: ["Canada"],
      interestedFields: ["Computer Science", "Data Science"],
      preferredIntake: "September",
      maxBudgetUsd: 25000,
      englishTest: { exam: "IELTS", score: 7 },
    });

    token = res.body.data.token;
    studentId = res.body.data.user.id;
  });

  it("returns recommendations for authenticated user via /me", async () => {
    const res = await request(app)
      .get("/api/recommendations/me")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.recommendations)).toBe(true);
    expect(res.body.data.recommendations.length).toBeGreaterThan(0);
  });

  it("returns recommendations via /:studentId", async () => {
    const res = await request(app)
      .get(`/api/recommendations/${studentId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.recommendations.length).toBeGreaterThan(0);
  });

  it("recommendations include matchScore and scoreBreakdown", async () => {
    const res = await request(app)
      .get("/api/recommendations/me")
      .set("Authorization", `Bearer ${token}`);

    const first = res.body.data.recommendations[0];
    expect(first.matchScore).toBeDefined();
    expect(first.scoreBreakdown).toBeDefined();
    expect(first.scoreBreakdown.country).toBe(35);
  });

  it("returns 401 without token", async () => {
    const res = await request(app).get("/api/recommendations/me");
    expect(res.status).toBe(401);
  });

  it("returns 404 for non-existent studentId", async () => {
    const fakeId = "64f1c2d3a1b2c3d4e5f60000";
    const res = await request(app)
      .get(`/api/recommendations/${fakeId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(404);
  });
});
