import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { HttpError } from "./errors.js";

export type AuthUser = {
  id: string;
  email: string;
  name: string | null;
};

export type AuthedRequest = Request & {
  user?: AuthUser;
};

function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new HttpError(500, "JWT_SECRET is not configured");
  }
  return secret;
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    { sub: user.id, email: user.email, name: user.name },
    jwtSecret(),
    { expiresIn: "7d" }
  );
}

export function requireAuth(
  req: AuthedRequest,
  _res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    next(new HttpError(401, "Authentication required"));
    return;
  }

  try {
    const payload = jwt.verify(header.slice(7), jwtSecret()) as {
      sub: string;
      email: string;
      name?: string | null;
    };
    req.user = {
      id: payload.sub,
      email: payload.email,
      name: payload.name ?? null,
    };
    next();
  } catch {
    next(new HttpError(401, "Invalid or expired token"));
  }
}
