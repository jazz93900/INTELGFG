import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    $queryRaw: vi.fn(),
    $disconnect: vi.fn(),
    user: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    playerProfile: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    gameProgress: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    levelCompletion: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      upsert: vi.fn(),
    },
    playerScore: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
    gesturePreference: {
      upsert: vi.fn(),
    },
    accessibilitySetting: {
      upsert: vi.fn(),
    },
    gameplayStatistic: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
  },
}));

vi.mock("../db/prisma.js", () => ({
  prisma: mockPrisma,
}));

import { createApp } from "../app.js";

describe("SIGNVERSE Backend API", () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/health returns 200 when database responds", async () => {
    mockPrisma.$queryRaw.mockResolvedValueOnce([{ "?column?": 1 }]);
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.database).toBe("connected");
  });

  it("POST /api/auth/guest creates an anonymous guest profile", async () => {
    const fakeProfile = {
      id: "prof_1",
      guestToken: "guest_1234567890abcdef",
      isGuest: true,
      displayName: "Lyra",
      avatarId: "astral-mage",
      totalScore: 0,
      sigilsCollected: 0,
      progress: { highestUnlockedLevel: 1, sigilsUnlocked: [] },
      gesturePrefs: { confidenceThreshold: 0.68 },
      accessibility: { captionsEnabled: true },
      statistics: { totalSessions: 0 },
    };

    mockPrisma.playerProfile.create.mockResolvedValueOnce(fakeProfile);
    mockPrisma.playerProfile.findUnique.mockResolvedValueOnce(fakeProfile);

    const res = await request(app)
      .post("/api/auth/guest")
      .send({ displayName: "Lyra" });

    expect(res.status).toBe(201);
    expect(res.body.guestToken).toBe("guest_1234567890abcdef");
    expect(res.body.profile.displayName).toBe("Lyra");
  });

  it("rejects unauthenticated access to /api/profile", async () => {
    const res = await request(app).get("/api/profile");
    expect(res.status).toBe(401);
  });

  it("validates level completion bounds and rejects invalid level numbers", async () => {
    mockPrisma.playerProfile.findUnique.mockResolvedValueOnce({
      id: "prof_1",
      guestToken: "guest_valid_token_123",
      isGuest: true,
    });

    const res = await request(app)
      .post("/api/game/levels/9/complete")
      .set("X-Guest-Token", "guest_valid_token_123")
      .send({
        score: 900,
        durationSec: 60,
        accuracy: 91,
        avgResponseMs: 480,
        spellsCast: 10,
        assistedCount: 0,
      });

    expect(res.status).toBe(400);
  });

  it("updates accessibility settings with valid payload", async () => {
    mockPrisma.playerProfile.findUnique.mockResolvedValueOnce({
      id: "prof_1",
      guestToken: "guest_valid_token_123",
      isGuest: true,
    });
    mockPrisma.accessibilitySetting.upsert.mockResolvedValueOnce({
      profileId: "prof_1",
      highContrast: true,
      captionsEnabled: true,
      extendedTiming: true,
      textScale: 1.2,
    });

    const res = await request(app)
      .put("/api/preferences/accessibility")
      .set("X-Guest-Token", "guest_valid_token_123")
      .send({
        highContrast: true,
        extendedTiming: true,
        textScale: 1.2,
      });

    expect(res.status).toBe(200);
    expect(res.body.accessibility.highContrast).toBe(true);
    expect(res.body.accessibility.extendedTiming).toBe(true);
  });
});
