import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { HttpError } from "../lib/errors.js";
import { requireAuth, type AuthedRequest } from "../lib/auth.js";
import { embedTexts } from "../lib/openai.js";
import { retrieveChunks } from "../rag/retrieve.js";
import { generateAnswer } from "../rag/generate.js";

export const chatRouter = Router();

const askSchema = z.object({
  question: z.string().min(2).max(2000),
  sessionId: z.string().uuid().optional(),
});

chatRouter.get("/health", (_req, res) => {
  res.json({ ok: true, service: "chat" });
});

chatRouter.use(requireAuth);

/**
 * POST /chat
 * Body: { question, sessionId? }
 * Response: { answer, citations, sessionId }
 */
chatRouter.post("/", async (req: AuthedRequest, res, next) => {
  try {
    const parsed = askSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "question is required (2–2000 chars)");
    }

    const { question } = parsed.data;
    let sessionId = parsed.data.sessionId;
    const userId = req.user!.id;

    if (sessionId) {
      const { rows } = await pool.query(
        `SELECT id FROM chat_sessions WHERE id = $1 AND user_id = $2`,
        [sessionId, userId]
      );
      if (!rows[0]) {
        throw new HttpError(404, "Chat session not found");
      }
    } else {
      const title =
        question.length > 60 ? `${question.slice(0, 57).trim()}…` : question;
      const { rows } = await pool.query<{ id: string }>(
        `INSERT INTO chat_sessions (user_id, title)
         VALUES ($1, $2)
         RETURNING id`,
        [userId, title]
      );
      sessionId = rows[0].id;
    }

    await pool.query(
      `INSERT INTO messages (session_id, role, content, citations)
       VALUES ($1, 'user', $2, '[]'::jsonb)`,
      [sessionId, question]
    );

    const [questionEmbedding] = await embedTexts([question]);
    const chunks = await retrieveChunks(questionEmbedding, userId, 5);
    const { answer, citations } = await generateAnswer(question, chunks);

    await pool.query(
      `INSERT INTO messages (session_id, role, content, citations)
       VALUES ($1, 'assistant', $2, $3::jsonb)`,
      [sessionId, answer, JSON.stringify(citations)]
    );

    res.json({
      sessionId,
      answer,
      citations,
    });
  } catch (err) {
    next(err);
  }
});
