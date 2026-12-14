import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { requireProfile } from "../middleware/auth.js";
import { getHydratedProfile } from "../services/profileService.js";

export const profileRouter = Router();

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(40).optional(),
  avatarId: z.string().trim().min(2).max(40).optional(),
});

profileRouter.get("/", requireProfile, async (req, res, next) => {
  try {
    const profile = await getHydratedProfile(req.auth!.profileId);
    res.json({ profile });
  } catch (err) {
    next(err);
  }
});

profileRouter.patch("/", requireProfile, async (req, res, next) => {
  try {
    const body = updateProfileSchema.parse(req.body);
    await prisma.playerProfile.update({
      where: { id: req.auth!.profileId },
      data: {
        ...(body.displayName ? { displayName: body.displayName } : {}),
        ...(body.avatarId ? { avatarId: body.avatarId } : {}),
      },
    });
    const profile = await getHydratedProfile(req.auth!.profileId);
    res.json({ profile });
  } catch (err) {
    next(err);
  }
});
