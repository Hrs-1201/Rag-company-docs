import { pool } from "../db/pool.js";
import { extractText, chunkText } from "./extract.js";
import { embedTexts } from "../lib/openai.js";
import { HttpError } from "../lib/errors.js";

type DocumentRow = {
  id: string;
  storage_path: string;
  mime_type: string;
  filename: string;
  status: string;
};

function toVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}

/**
 * Ingest pipeline: extract → chunk → embed → store.
 */
export async function ingestDocument(documentId: string): Promise<void> {
  const { rows } = await pool.query<DocumentRow>(
    `SELECT id, storage_path, mime_type, filename, status
     FROM documents WHERE id = $1`,
    [documentId]
  );
  const doc = rows[0];
  if (!doc) {
    throw new HttpError(404, "Document not found");
  }

  await pool.query(
    `UPDATE documents SET status = 'processing' WHERE id = $1`,
    [documentId]
  );

  try {
    const text = await extractText(doc.storage_path, doc.mime_type);
    const chunks = chunkText(text);
    if (chunks.length === 0) {
      throw new HttpError(400, "No text chunks produced from document");
    }

    // Embed in batches to stay under API payload limits
    const batchSize = 64;
    const embeddings: number[][] = [];
    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize);
      const vectors = await embedTexts(batch);
      embeddings.push(...vectors);
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(`DELETE FROM chunks WHERE document_id = $1`, [
        documentId,
      ]);

      for (let i = 0; i < chunks.length; i++) {
        await client.query(
          `INSERT INTO chunks (document_id, chunk_index, content, embedding, metadata)
           VALUES ($1, $2, $3, $4::vector, $5::jsonb)`,
          [
            documentId,
            i,
            chunks[i],
            toVectorLiteral(embeddings[i]),
            JSON.stringify({
              filename: doc.filename,
              charCount: chunks[i].length,
            }),
          ]
        );
      }

      await client.query(
        `UPDATE documents
         SET status = 'ready', chunk_count = $2
         WHERE id = $1`,
        [documentId, chunks.length]
      );
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    await pool.query(
      `UPDATE documents SET status = 'failed', chunk_count = 0 WHERE id = $1`,
      [documentId]
    );
    throw err;
  }
}
