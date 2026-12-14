import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { requireProfile } from "../middleware/auth.js";

export const statsRouter = Router();

const recordSessionSchema = z.object({
  levelNumber: z.number().int().min(1).max(4),
  score: z.number().int().min(0).max(100000),
  gesturesAttempted: z.number().int().min(0).max(10000),
  gesturesSucceeded: z.number().int().min(0).max(10000),
  falseActivations: z.number().int().min(0).max(5000),
  avgInferenceLatencyMs: z.number().min(0).max(5000),
  avgResponseTimeMs: z.number().min(0).max(30000),
  adaptiveInterventionsCount: z.number().int().min(0).max(500),
});

statsRouter.get("/", requireProfile, async (req, res, next) => {
  try {
    const profileId = req.auth!.profileId;
    const [statistics, scores, completions] = await Promise.all([
      prisma.gameplayStatistic.findUnique({ where: { profileId } }),
      prisma.playerScore.findMany({
        where: { profileId },
        orderBy: { createdAt: "asc" },
        take: 30,
      }),
      prisma.levelCompletion.findMany({
        where: { profileId },
        orderBy: { levelNumber: "asc" },
      }),
    ]);

    res.json({ statistics, scores, completions });
  } catch (err) {
    next(err);
  }
});

statsRouter.post("/session", requireProfile, async (req, res, next) => {
  try {
    const body = recordSessionSchema.parse(req.body);
    const profileId = req.auth!.profileId;

    const current = await prisma.gameplayStatistic.findUnique({ where: { profileId } });
    const prevSessions = current?.totalSessions ?? 0;
    const nextSessions = prevSessions + 1;

    const prevLatency = current?.avgInferenceLatencyMs ?? 0;
    const nextLatency =
      prevSessions === 0
        ? body.avgInferenceLatencyMs
        : (prevLatency * prevSessions + body.avgInferenceLatencyMs) / nextSessions;

    const prevResponse = current?.avgResponseTimeMs ?? 0;
    const nextResponse =
      prevSessions === 0
        ? body.avgResponseTimeMs
        : (prevResponse * prevSessions + body.avgResponseTimeMs) / nextSessions;

    const history = Array.isArray(current?.recentHistory)
      ? (current!.recentHistory as Prisma.InputJsonArray)
      : [];
    const accuracy =
      body.gesturesAttempted > 0
        ? Number(((body.gesturesSucceeded / body.gesturesAttempted) * 100).toFixed(1))
        : 100;

    const updatedHistory: Prisma.InputJsonArray = [
      ...history.slice(-11),
      {
        label: `L${body.levelNumber} #${nextSessions}`,
        score: body.score,
        accuracy,
        responseMs: Math.round(body.avgResponseTimeMs),
      },
    ];

    const updated = await prisma.gameplayStatistic.upsert({
      where: { profileId },
      create: {
        profileId,
        totalSessions: 1,
        totalGesturesAttempted: body.gesturesAttempted,
        totalGesturesSucceeded: body.gesturesSucceeded,
        totalFalseActivations: body.falseActivations,
        avgInferenceLatencyMs: Number(body.avgInferenceLatencyMs.toFixed(2)),
        avgResponseTimeMs: Math.round(body.avgResponseTimeMs),
        adaptiveInterventionsCount: body.adaptiveInterventionsCount,
        recentHistory: updatedHistory,
      },
      update: {
        totalSessions: nextSessions,
        totalGesturesAttempted: { increment: body.gesturesAttempted },
        totalGesturesSucceeded: { increment: body.gesturesSucceeded },
        totalFalseActivations: { increment: body.falseActivations },
        avgInferenceLatencyMs: Number(nextLatency.toFixed(2)),
        avgResponseTimeMs: Math.round(nextResponse),
        adaptiveInterventionsCount: { increment: body.adaptiveInterventionsCount },
        recentHistory: updatedHistory,
      },
    });

    res.json({ statistics: updated });
  } catch (err) {
    next(err);
  }
});
