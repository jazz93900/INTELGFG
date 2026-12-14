import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { requireProfile } from "../middleware/auth.js";
import { HttpError } from "../middleware/errorHandler.js";
import { getHydratedProfile, LEVEL_NAMES, LEVEL_SIGILS } from "../services/profileService.js";

export const gameRouter = Router();

const completeLevelSchema = z.object({
  score: z.number().int().min(0).max(100000),
  durationSec: z.number().int().min(1).max(36000),
  accuracy: z.number().min(0).max(100),
  avgResponseMs: z.number().int().min(0).max(30000),
  spellsCast: z.number().int().min(0).max(5000),
  assistedCount: z.number().int().min(0).max(500),
  stars: z.number().int().min(1).max(3).optional(),
});

gameRouter.get("/progress", requireProfile, async (req, res, next) => {
  try {
    const profileId = req.auth!.profileId;
    const [progress, completions, scores] = await Promise.all([
      prisma.gameProgress.findUnique({ where: { profileId } }),
      prisma.levelCompletion.findMany({
        where: { profileId },
        orderBy: { levelNumber: "asc" },
      }),
      prisma.playerScore.findMany({
        where: { profileId },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
    ]);

    res.json({ progress, completions, scores });
  } catch (err) {
    next(err);
  }
});

gameRouter.post("/levels/:levelNumber/complete", requireProfile, async (req, res, next) => {
  try {
    const levelNumber = Number(req.params.levelNumber);
    if (!Number.isInteger(levelNumber) || levelNumber < 1 || levelNumber > 4) {
      throw new HttpError(400, "Level number must be between 1 and 4.");
    }

    const body = completeLevelSchema.parse(req.body);
    const profileId = req.auth!.profileId;

    const computedStars =
      body.stars ?? (body.score >= 1200 && body.accuracy >= 80 ? 3 : body.score >= 700 ? 2 : 1);

    const existingCompletion = await prisma.levelCompletion.findUnique({
      where: {
        profileId_levelNumber: { profileId, levelNumber },
      },
    });

    await prisma.levelCompletion.upsert({
      where: {
        profileId_levelNumber: { profileId, levelNumber },
      },
      create: {
        profileId,
        levelNumber,
        levelName: LEVEL_NAMES[levelNumber],
        completed: true,
        stars: computedStars,
        bestScore: body.score,
        bestTimeSec: body.durationSec,
        attempts: 1,
        completedAt: new Date(),
      },
      update: {
        completed: true,
        stars: Math.max(existingCompletion?.stars ?? 0, computedStars),
        bestScore: Math.max(existingCompletion?.bestScore ?? 0, body.score),
        bestTimeSec: existingCompletion?.bestTimeSec
          ? Math.min(existingCompletion.bestTimeSec, body.durationSec)
          : body.durationSec,
        attempts: { increment: 1 },
        completedAt: new Date(),
      },
    });

    await prisma.playerScore.create({
      data: {
        profileId,
        levelNumber,
        score: body.score,
        accuracy: body.accuracy,
        avgResponseMs: body.avgResponseMs,
        spellsCast: body.spellsCast,
        assistedCount: body.assistedCount,
        durationSec: body.durationSec,
      },
    });

    const currentProgress = await prisma.gameProgress.findUnique({ where: { profileId } });
    const existingSigils = Array.isArray(currentProgress?.sigilsUnlocked)
      ? (currentProgress!.sigilsUnlocked as string[])
      : [];
    const earnedSigils = LEVEL_SIGILS[levelNumber] ?? [];
    const mergedSigils = Array.from(new Set([...existingSigils, ...earnedSigils]));

    const nextUnlocked = Math.min(
      4,
      Math.max(currentProgress?.highestUnlockedLevel ?? 1, levelNumber + 1)
    );

    await prisma.gameProgress.update({
      where: { profileId },
      data: {
        highestUnlockedLevel: nextUnlocked,
        sigilsUnlocked: mergedSigils,
        totalPlayTimeSec: { increment: body.durationSec },
        lastPlayedLevel: levelNumber,
        lastPlayedAt: new Date(),
      },
    });

    // Recompute best total score across all completed levels
    const allCompletions = await prisma.levelCompletion.findMany({ where: { profileId } });
    const totalBestScore = allCompletions.reduce((sum, c) => sum + c.bestScore, 0);

    await prisma.playerProfile.update({
      where: { id: profileId },
      data: {
        totalScore: totalBestScore,
        sigilsCollected: mergedSigils.length,
      },
    });

    const profile = await getHydratedProfile(profileId);
    res.json({
      message: `Level ${levelNumber} completed`,
      earnedSigils,
      profile,
    });
  } catch (err) {
    next(err);
  }
});

gameRouter.get("/leaderboard", async (_req, res, next) => {
  try {
    const topPlayers = await prisma.playerProfile.findMany({
      orderBy: [{ sigilsCollected: "desc" }, { totalScore: "desc" }],
      take: 10,
      select: {
        id: true,
        displayName: true,
        avatarId: true,
        totalScore: true,
        sigilsCollected: true,
        isGuest: true,
      },
    });
    res.json({ leaderboard: topPlayers });
  } catch (err) {
    next(err);
  }
});
