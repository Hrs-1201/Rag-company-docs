import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { HttpError } from "../lib/errors.js";
import {
  requireAuth,
  signToken,
  type AuthedRequest,
} from "../lib/auth.js";

export const authRouter = Router();

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1).max(120).optional(),
});

authRouter.get("/health", (_req, res) => {
  res.json({ ok: true, service: "auth" });
});

authRouter.post("/signup", async (req, res, next) => {
  try {
    const parsed = credentialsSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "Valid email and password (min 6) required");
    }
    const { email, password, name } = parsed.data;
    const passwordHash = await bcrypt.hash(password, 10);

    let user;
    try {
      const result = await pool.query<{
        id: string;
        email: string;
        name: string | null;
      }>(
        `INSERT INTO users (email, password_hash, name)
         VALUES ($1, $2, $3)
         RETURNING id, email, name`,
        [email.toLowerCase(), passwordHash, name ?? null]
      );
      user = result.rows[0];
    } catch (err) {
      if (
        typeof err === "object" &&
        err &&
        "code" in err &&
        (err as { code: string }).code === "23505"
      ) {
        throw new HttpError(409, "Email already registered");
      }
      throw err;
    }

    const token = signToken(user);
    res.status(201).json({
      token,
      user: { id: user.id, email: user.email, name: user.name },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const parsed = credentialsSchema
      .pick({ email: true, password: true })
      .safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "Email and password required");
    }

    const email = parsed.data.email.toLowerCase();
    const { rows } = await pool.query<{
      id: string;
      email: string;
      name: string | null;
      password_hash: string;
    }>(
      `SELECT id, email, name, password_hash FROM users WHERE email = $1`,
      [email]
    );
    const user = rows[0];
    if (!user) {
      throw new HttpError(401, "Invalid email or password");
    }

    const ok = await bcrypt.compare(parsed.data.password, user.password_hash);
    if (!ok) {
      throw new HttpError(401, "Invalid email or password");
    }

    const token = signToken({
      id: user.id,
      email: user.email,
      name: user.name,
    });
    res.json({
      token,
      user: { id: user.id, email: user.email, name: user.name },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get("/me", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { rows } = await pool.query<{
      id: string;
      email: string;
      name: string | null;
      created_at: Date;
    }>(`SELECT id, email, name, created_at FROM users WHERE id = $1`, [
      req.user!.id,
    ]);
    const user = rows[0];
    if (!user) {
      throw new HttpError(401, "User not found");
    }
    res.json({ user });
  } catch (err) {
    next(err);
  }
});
