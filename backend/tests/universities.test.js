const request = require("supertest");
const app = require("../src/app");
const University = require("../src/models/University");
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

async function seedUniversities() {
  await University.insertMany([
    {
      name: "University of Toronto",
      country: "Canada",
      city: "Toronto",
      partnerType: "direct",
      qsRanking: 25,
      scholarshipAvailable: true,
      popularScore: 95,
      tags: ["research", "engineering"],
    },
    {
      name: "University of Melbourne",
      country: "Australia",
      city: "Melbourne",
      partnerType: "direct",
      qsRanking: 33,
      scholarshipAvailable: false,
      popularScore: 88,
      tags: ["medicine", "arts"],
    },
    {
      name: "University of Southampton",
      country: "UK",
      city: "Southampton",
      partnerType: "institution-partner",
      qsRanking: 78,
      scholarshipAvailable: true,
      popularScore: 72,
      tags: ["engineering", "science"],
    },
  ]);
}

describe("GET /api/universities", () => {
  beforeEach(seedUniversities);

  it("returns a paginated list of universities", async () => {
    const res = await request(app).get("/api/universities");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta).toHaveProperty("total");
    expect(res.body.meta).toHaveProperty("page");
    expect(res.body.meta).toHaveProperty("totalPages");
  });

  it("filters by country", async () => {
    const res = await request(app).get("/api/universities?country=Canada");

    expect(res.status).toBe(200);
    expect(res.body.data.every((u) => u.country === "Canada")).toBe(true);
  });

  it("filters by scholarshipAvailable", async () => {
    const res = await request(app).get("/api/universities?scholarshipAvailable=true");

    expect(res.status).toBe(200);
    expect(res.body.data.every((u) => u.scholarshipAvailable === true)).toBe(true);
  });

  it("supports search query", async () => {
    const res = await request(app).get("/api/universities?q=Melbourne");

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0].name).toContain("Melbourne");
  });

  it("supports pagination", async () => {
    const res = await request(app).get("/api/universities?page=1&limit=2");

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeLessThanOrEqual(2);
    expect(res.body.meta.limit).toBe(2);
  });

  it("sorts by name", async () => {
    const res = await request(app).get("/api/universities?sortBy=name");

    expect(res.status).toBe(200);
    const names = res.body.data.map((u) => u.name);
    const sorted = [...names].sort();
    expect(names).toEqual(sorted);
  });
});

describe("GET /api/universities/popular", () => {
  beforeEach(seedUniversities);

  it("returns popular universities with cache metadata", async () => {
    const res = await request(app).get("/api/universities/popular");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta.cache).toBe("miss");
  });

  it("returns cached result on second call", async () => {
    await request(app).get("/api/universities/popular");
    const res = await request(app).get("/api/universities/popular");

    expect(res.body.meta.cache).toBe("hit");
  });
});
