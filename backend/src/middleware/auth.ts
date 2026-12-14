import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { prisma } from "../db/prisma.js";

export interface AuthPayload {
  userId?: string;
  profileId: string;
  isGuest: boolean;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthPayload;
    }
  }
}

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: "30d" });
}

/**
 * Resolves the active player profile from either a Bearer JWT or X-Guest-Token header.
 */
export async function requireProfile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.slice(7);
      const decoded = jwt.verify(token, env.jwtSecret) as AuthPayload;
      const profile = await prisma.playerProfile.findUnique({
        where: { id: decoded.profileId },
      });
      if (!profile) {
        res.status(401).json({ error: "Player profile not found for token." });
        return;
      }
      req.auth = {
        userId: profile.userId ?? undefined,
        profileId: profile.id,
        isGuest: profile.isGuest,
      };
      next();
      return;
    }

    const guestToken = req.headers["x-guest-token"];
    if (typeof guestToken === "string" && guestToken.trim().length >= 8) {
      const profile = await prisma.playerProfile.findUnique({
        where: { guestToken: guestToken.trim() },
      });
      if (!profile) {
        res.status(401).json({ error: "Guest session not found. Please initialize a guest session." });
        return;
      }
      req.auth = {
        profileId: profile.id,
        isGuest: true,
      };
      next();
      return;
    }

    res.status(401).json({
      error: "Authentication required. Provide a Bearer token or X-Guest-Token header.",
    });
  } catch (err) {
    res.status(401).json({ error: "Invalid or expired authentication credentials." });
  }
}
