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

// ─── Helpers ──────────────────────────────────────────────────────────────────

let emailCounter = 0;

async function registerAndLogin(overrides = {}) {
  emailCounter += 1;
  const payload = {
    fullName: "Student One",
    email: `student${emailCounter}@test.com`,
    password: "Password123",
    ...overrides,
  };
  const res = await request(app).post("/api/auth/register").send(payload);
  return res.body.data.token;
}

async function createTestProgram() {
  const university = await University.create({
    name: "Test University",
    country: "Canada",
    city: "Toronto",
    partnerType: "direct",
    popularScore: 80,
  });

  const program = await Program.create({
    university: university._id,
    universityName: "Test University",
    country: "Canada",
    city: "Toronto",
    title: "MSc Computer Science",
    field: "Computer Science",
    degreeLevel: "master",
    tuitionFeeUsd: 20000,
    intakes: ["September", "January"],
    minimumIelts: 6.5,
  });

  return { university, program };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("POST /api/applications", () => {
  it("creates an application successfully", async () => {
    const token = await registerAndLogin();
    const { program } = await createTestProgram();

    const res = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${token}`)
      .send({ programId: program._id.toString(), intake: "September" });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe("draft");
    expect(res.body.data.intake).toBe("September");
  });

  it("prevents duplicate applications", async () => {
    const token = await registerAndLogin();
    const { program } = await createTestProgram();

    await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${token}`)
      .send({ programId: program._id.toString(), intake: "September" });

    const res = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${token}`)
      .send({ programId: program._id.toString(), intake: "September" });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it("returns 400 for invalid intake", async () => {
    const token = await registerAndLogin();
    const { program } = await createTestProgram();

    const res = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${token}`)
      .send({ programId: program._id.toString(), intake: "March" });

    expect(res.status).toBe(400);
  });

  it("returns 401 without authentication", async () => {
    const { program } = await createTestProgram();
    const res = await request(app)
      .post("/api/applications")
      .send({ programId: program._id.toString(), intake: "September" });

    expect(res.status).toBe(401);
  });
});

describe("PATCH /api/applications/:id/status", () => {
  it("transitions status from draft to submitted", async () => {
    const token = await registerAndLogin();
    const { program } = await createTestProgram();

    const createRes = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${token}`)
      .send({ programId: program._id.toString(), intake: "September" });

    const applicationId = createRes.body.data._id;

    const statusRes = await request(app)
      .patch(`/api/applications/${applicationId}/status`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "submitted", note: "Submitting my application" });

    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.status).toBe("submitted");
    expect(statusRes.body.data.timeline).toHaveLength(2);
  });

  it("rejects invalid status transition", async () => {
    const token = await registerAndLogin();
    const { program } = await createTestProgram();

    const createRes = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${token}`)
      .send({ programId: program._id.toString(), intake: "September" });

    const applicationId = createRes.body.data._id;

    // Can't jump from draft → enrolled
    const statusRes = await request(app)
      .patch(`/api/applications/${applicationId}/status`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "enrolled" });

    expect(statusRes.status).toBe(422);
    expect(statusRes.body.success).toBe(false);
  });
});

describe("DELETE /api/applications/:id", () => {
  it("withdraws a draft application", async () => {
    const token = await registerAndLogin();
    const { program } = await createTestProgram();

    const createRes = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${token}`)
      .send({ programId: program._id.toString(), intake: "September" });

    const applicationId = createRes.body.data._id;

    const deleteRes = await request(app)
      .delete(`/api/applications/${applicationId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.success).toBe(true);
  });

  it("cannot withdraw a submitted application", async () => {
    const token = await registerAndLogin();
    const { program } = await createTestProgram();

    const createRes = await request(app)
      .post("/api/applications")
      .set("Authorization", `Bearer ${token}`)
      .send({ programId: program._id.toString(), intake: "September" });

    const applicationId = createRes.body.data._id;

    // Submit it first
    await request(app)
      .patch(`/api/applications/${applicationId}/status`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "submitted" });

    const deleteRes = await request(app)
      .delete(`/api/applications/${applicationId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(deleteRes.status).toBe(422);
  });
});
