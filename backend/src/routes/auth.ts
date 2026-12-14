import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { signToken } from "../middleware/auth.js";
import { HttpError } from "../middleware/errorHandler.js";
import { createFullProfile, getHydratedProfile } from "../services/profileService.js";

export const authRouter = Router();

const guestSchema = z.object({
  displayName: z.string().trim().min(2).max(40).optional(),
  avatarId: z.string().trim().min(2).max(40).optional(),
  existingGuestToken: z.string().trim().min(8).optional(),
});

const registerSchema = z.object({
  username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(6).max(100),
  displayName: z.string().trim().min(2).max(40).optional(),
  avatarId: z.string().trim().min(2).max(40).optional(),
});

const loginSchema = z.object({
  emailOrUsername: z.string().trim().min(2),
  password: z.string().min(1),
});

authRouter.post("/guest", async (req, res, next) => {
  try {
    const body = guestSchema.parse(req.body ?? {});

    if (body.existingGuestToken) {
      const existing = await prisma.playerProfile.findUnique({
        where: { guestToken: body.existingGuestToken },
      });
      if (existing) {
        const hydrated = await getHydratedProfile(existing.id);
        res.json({
          guestToken: existing.guestToken,
          profile: hydrated,
        });
        return;
      }
    }

    const created = await createFullProfile({
      isGuest: true,
      displayName: body.displayName || "Arcane Traveler",
      avatarId: body.avatarId || "astral-mage",
    });

    const hydrated = await getHydratedProfile(created.id);
    res.status(201).json({
      guestToken: created.guestToken,
      profile: hydrated,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/register", async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);

    const conflict = await prisma.user.findFirst({
      where: {
        OR: [{ email: body.email }, { username: body.username }],
      },
    });
    if (conflict) {
      throw new HttpError(409, "Username or email is already registered.");
    }

    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await prisma.user.create({
      data: {
        username: body.username,
        email: body.email,
        passwordHash,
      },
    });

    const profile = await createFullProfile({
      userId: user.id,
      isGuest: false,
      displayName: body.displayName || body.username,
      avatarId: body.avatarId || "astral-mage",
    });

    const token = signToken({
      userId: user.id,
      profileId: profile.id,
      isGuest: false,
    });

    const hydrated = await getHydratedProfile(profile.id);
    res.status(201).json({ token, profile: hydrated });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const identifier = body.emailOrUsername.toLowerCase();

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: identifier }, { username: body.emailOrUsername }],
      },
      include: { profile: true },
    });

    if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
      throw new HttpError(401, "Invalid username/email or password.");
    }

    let profileId = user.profile?.id;
    if (!profileId) {
      const created = await createFullProfile({
        userId: user.id,
        isGuest: false,
        displayName: user.username,
      });
      profileId = created.id;
    }

    const token = signToken({
      userId: user.id,
      profileId,
      isGuest: false,
    });

    const hydrated = await getHydratedProfile(profileId);
    res.json({ token, profile: hydrated });
  } catch (err) {
    next(err);
  }
});
