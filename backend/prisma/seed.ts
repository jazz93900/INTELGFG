import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const demoEmail = "lyra@signverse.game";
  const existing = await prisma.user.findUnique({ where: { email: demoEmail } });

  if (!existing) {
    const passwordHash = await bcrypt.hash("SignverseDemo2026!", 10);
    const user = await prisma.user.create({
      data: {
        username: "LyraAstral",
        email: demoEmail,
        passwordHash,
      },
    });

    const profile = await prisma.playerProfile.create({
      data: {
        userId: user.id,
        isGuest: false,
        displayName: "Lyra the Starweaver",
        avatarId: "astral-mage",
        totalScore: 2450,
        sigilsCollected: 2,
      },
    });

    await prisma.gameProgress.create({
      data: {
        profileId: profile.id,
        highestUnlockedLevel: 3,
        sigilsUnlocked: ["spark", "verdant"],
        totalPlayTimeSec: 420,
        lastPlayedLevel: 3,
      },
    });

    await prisma.levelCompletion.createMany({
      data: [
        {
          profileId: profile.id,
          levelNumber: 1,
          levelName: "The First Spark",
          completed: true,
          stars: 3,
          bestScore: 1150,
          bestTimeSec: 84,
          attempts: 1,
          completedAt: new Date(),
        },
        {
          profileId: profile.id,
          levelNumber: 2,
          levelName: "The Enchanted Forest",
          completed: true,
          stars: 2,
          bestScore: 1300,
          bestTimeSec: 135,
          attempts: 2,
          completedAt: new Date(),
        },
      ],
    });

    await prisma.playerScore.createMany({
      data: [
        {
          profileId: profile.id,
          levelNumber: 1,
          score: 1150,
          accuracy: 92.5,
          avgResponseMs: 540,
          spellsCast: 14,
          assistedCount: 1,
          durationSec: 84,
        },
        {
          profileId: profile.id,
          levelNumber: 2,
          score: 1300,
          accuracy: 88.0,
          avgResponseMs: 610,
          spellsCast: 22,
          assistedCount: 2,
          durationSec: 135,
        },
      ],
    });

    await prisma.gesturePreference.create({
      data: {
        profileId: profile.id,
        calibrationDone: true,
      },
    });

    await prisma.accessibilitySetting.create({
      data: {
        profileId: profile.id,
      },
    });

    await prisma.gameplayStatistic.create({
      data: {
        profileId: profile.id,
        totalSessions: 2,
        totalGesturesAttempted: 40,
        totalGesturesSucceeded: 36,
        totalFalseActivations: 2,
        avgInferenceLatencyMs: 22.4,
        avgResponseTimeMs: 575,
        adaptiveInterventionsCount: 3,
        recentHistory: [
          { label: "Trial 1", score: 1150, accuracy: 92.5, responseMs: 540 },
          { label: "Trial 2", score: 1300, accuracy: 88.0, responseMs: 610 },
        ],
      },
    });

    console.log("Seeded demo player LyraAstral (lyra@signverse.game / SignverseDemo2026!)");
  } else {
    console.log("Demo player already exists; skipping seed.");
  }
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
