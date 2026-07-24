import { pool } from "../db/pool.js";

export type RetrievedChunk = {
  id: string;
  documentId: string;
  filename: string;
  content: string;
  chunkIndex: number;
  score: number;
};

function toVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}

/**
 * Cosine similarity search over chunk embeddings for a user's ready docs.
 * pgvector `<=>` is cosine distance; score = 1 - distance.
 */
export async function retrieveChunks(
  questionEmbedding: number[],
  userId: string,
  topK = 5
): Promise<RetrievedChunk[]> {
  const { rows } = await pool.query<{
    id: string;
    document_id: string;
    filename: string;
    content: string;
    chunk_index: number;
    distance: number;
  }>(
    `SELECT
       c.id,
       c.document_id,
       d.filename,
       c.content,
       c.chunk_index,
       (c.embedding <=> $1::vector) AS distance
     FROM chunks c
     INNER JOIN documents d ON d.id = c.document_id
     WHERE d.user_id = $2
       AND d.status = 'ready'
     ORDER BY c.embedding <=> $1::vector
     LIMIT $3`,
    [toVectorLiteral(questionEmbedding), userId, topK]
  );

  return rows.map((row) => ({
    id: row.id,
    documentId: row.document_id,
    filename: row.filename,
    content: row.content,
    chunkIndex: row.chunk_index,
    score: 1 - Number(row.distance),
  }));
}
