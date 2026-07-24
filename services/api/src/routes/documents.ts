import { Router } from "express";
import multer from "multer";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { pool } from "../db/pool.js";
import { HttpError } from "../lib/errors.js";
import { requireAuth, type AuthedRequest } from "../lib/auth.js";
import {
  ensureUploadDir,
  isAllowedUpload,
  mimeForFilename,
} from "../lib/files.js";
import { ingestDocument } from "../rag/ingest.js";

export const documentsRouter = Router();

const upload = multer({
  storage: multer.diskStorage({
    destination: async (req, _file, cb) => {
      try {
        const userId = (req as AuthedRequest).user!.id;
        const dir = await ensureUploadDir(userId);
        cb(null, dir);
      } catch (err) {
        cb(err as Error, "");
      }
    },
    filename: (_req, file, cb) => {
      const safe = file.originalname.replace(/[^\w.\-() ]+/g, "_");
      cb(null, `${randomUUID()}-${safe}`);
    },
  }),
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedUpload(file.originalname, file.mimetype)) {
      cb(
        new HttpError(
          400,
          "Unsupported file type. Upload PDF, Markdown, or TXT."
        )
      );
      return;
    }
    cb(null, true);
  },
});

documentsRouter.get("/health", (_req, res) => {
  res.json({ ok: true, service: "documents" });
});

documentsRouter.use(requireAuth);

documentsRouter.get("/", async (req: AuthedRequest, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, title, filename, mime_type AS "mimeType", status,
              chunk_count AS "chunkCount", created_at AS "createdAt"
       FROM documents
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user!.id]
    );
    res.json({ documents: rows });
  } catch (err) {
    next(err);
  }
});

documentsRouter.get("/:id", async (req: AuthedRequest, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, title, filename, mime_type AS "mimeType", status,
              chunk_count AS "chunkCount", created_at AS "createdAt"
       FROM documents
       WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user!.id]
    );
    const document = rows[0];
    if (!document) {
      throw new HttpError(404, "Document not found");
    }
    res.json({ document });
  } catch (err) {
    next(err);
  }
});

documentsRouter.post(
  "/",
  upload.single("file"),
  async (req: AuthedRequest, res, next) => {
    try {
      if (!req.file) {
        throw new HttpError(400, "file field is required");
      }

      const original = req.file.originalname;
      const title =
        typeof req.body.title === "string" && req.body.title.trim()
          ? req.body.title.trim()
          : path.parse(original).name;
      const mimeType =
        req.file.mimetype && req.file.mimetype !== "application/octet-stream"
          ? req.file.mimetype
          : mimeForFilename(original);

      const { rows } = await pool.query(
        `INSERT INTO documents
           (user_id, title, filename, mime_type, storage_path, status)
         VALUES ($1, $2, $3, $4, $5, 'pending')
         RETURNING id, title, filename, mime_type AS "mimeType", status,
                   chunk_count AS "chunkCount", created_at AS "createdAt"`,
        [req.user!.id, title, original, mimeType, req.file.path]
      );
      const document = rows[0];

      try {
        await ingestDocument(document.id);
      } catch (err) {
        const message =
          err instanceof HttpError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Ingest failed";
        const { rows: failedRows } = await pool.query(
          `SELECT id, title, filename, mime_type AS "mimeType", status,
                  chunk_count AS "chunkCount", created_at AS "createdAt"
           FROM documents WHERE id = $1`,
          [document.id]
        );
        res.status(502).json({
          error: message,
          document: failedRows[0] ?? document,
        });
        return;
      }

      const { rows: readyRows } = await pool.query(
        `SELECT id, title, filename, mime_type AS "mimeType", status,
                chunk_count AS "chunkCount", created_at AS "createdAt"
         FROM documents WHERE id = $1`,
        [document.id]
      );
      res.status(201).json({ document: readyRows[0] });
    } catch (err) {
      next(err);
    }
  }
);
