import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { requireProfile } from "../middleware/auth.js";

export const preferencesRouter = Router();

const gestureActionEnum = z.enum(["shield", "attack", "special", "portal"]);

const gesturePrefsSchema = z.object({
  mappings: z
    .object({
      open_palm: gestureActionEnum,
      closed_fist: gestureActionEnum,
      two_fingers: gestureActionEnum,
      circular_motion: gestureActionEnum,
    })
    .optional(),
  confidenceThreshold: z.number().min(0.4).max(0.95).optional(),
  smoothingFrames: z.number().int().min(1).max(12).optional(),
  sensitivity: z.number().min(0.5).max(1.8).optional(),
  calibrationDone: z.boolean().optional(),
});

const accessibilitySchema = z.object({
  captionsEnabled: z.boolean().optional(),
  visualSoundIndicators: z.boolean().optional(),
  directionalIndicators: z.boolean().optional(),
  highContrast: z.boolean().optional(),
  textScale: z.number().min(0.9).max(1.5).optional(),
  animationIntensity: z.enum(["full", "reduced", "minimal"]).optional(),
  extendedTiming: z.boolean().optional(),
  simplifiedMode: z.boolean().optional(),
  adaptiveAssistanceEnabled: z.boolean().optional(),
  keyboardFallbackEnabled: z.boolean().optional(),
});

preferencesRouter.put("/gestures", requireProfile, async (req, res, next) => {
  try {
    const body = gesturePrefsSchema.parse(req.body);
    const updated = await prisma.gesturePreference.upsert({
      where: { profileId: req.auth!.profileId },
      create: {
        profileId: req.auth!.profileId,
        ...body,
      },
      update: body,
    });
    res.json({ gesturePrefs: updated });
  } catch (err) {
    next(err);
  }
});

preferencesRouter.put("/accessibility", requireProfile, async (req, res, next) => {
  try {
    const body = accessibilitySchema.parse(req.body);
    const updated = await prisma.accessibilitySetting.upsert({
      where: { profileId: req.auth!.profileId },
      create: {
        profileId: req.auth!.profileId,
        ...body,
      },
      update: body,
    });
    res.json({ accessibility: updated });
  } catch (err) {
    next(err);
  }
});
