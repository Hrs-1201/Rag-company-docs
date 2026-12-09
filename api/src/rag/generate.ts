import {
  chatModel,
  chatProvider,
  getOpenAI,
  mapOpenAIError,
} from "../lib/openai.js";
import type { RetrievedChunk } from "./retrieve.js";

export type Citation = {
  filename: string;
  snippet: string;
  documentId: string;
};

export type GenerateResult = {
  answer: string;
  citations: Citation[];
};

const WEAK_SCORE = 0.12;
const LOCAL_WEAK_SCORE = 0.08;

function snippetFrom(content: string, max = 180): string {
  const clean = content.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trim()}…`;
}

function buildCitations(chunks: RetrievedChunk[]): Citation[] {
  const seen = new Set<string>();
  const citations: Citation[] = [];
  for (const chunk of chunks) {
    const key = `${chunk.documentId}:${chunk.chunkIndex}`;
    if (seen.has(key)) continue;
    seen.add(key);
    citations.push({
      filename: chunk.filename,
      snippet: snippetFrom(chunk.content),
      documentId: chunk.documentId,
    });
    if (citations.length >= 3) break;
  }
  return citations;
}

function noContextAnswer(): GenerateResult {
  return {
    answer:
      "I couldn’t find that in the uploaded company documents. Try rephrasing, or upload a doc that covers this topic.",
    citations: [],
  };
}

function localGenerate(
  question: string,
  chunks: RetrievedChunk[]
): GenerateResult {
  const strong = chunks.filter((c) => c.score >= LOCAL_WEAK_SCORE);
  if (strong.length === 0) return noContextAnswer();

  const stop = new Set([
    "the",
    "and",
    "for",
    "are",
    "what",
    "how",
    "who",
    "when",
    "where",
    "why",
    "does",
    "do",
    "is",
    "our",
    "you",
    "with",
    "from",
    "that",
    "this",
    "have",
    "get",
    "can",
  ]);

  const qTokens = new Set(
    question
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 2 && !stop.has(t))
  );

  const sentences: { text: string; overlap: number }[] = [];
  for (const chunk of strong.slice(0, 4)) {
    const parts = chunk.content
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 20);

    for (const sentence of parts) {
      const overlap = sentence
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((t) => qTokens.has(t)).length;
      if (overlap > 0) {
        sentences.push({ text: sentence, overlap });
      }
    }
  }

  sentences.sort((a, b) => b.overlap - a.overlap);

  // Local hash embeddings are coarse — require keyword overlap to avoid inventing.
  if (sentences.length === 0 || (sentences[0]?.overlap ?? 0) < 1) {
    return noContextAnswer();
  }

  const unique = [...new Set(sentences.map((s) => s.text))].slice(0, 3);
  const answer = `${unique.join(" ")}\n\n(Answer grounded in retrieved document snippets${
    chatProvider() === "local" ? "; local mode — no LLM" : ""
  }.)`;

  return {
    answer,
    citations: buildCitations(strong),
  };
}

async function openaiGenerate(
  question: string,
  chunks: RetrievedChunk[]
): Promise<GenerateResult> {
  const strong = chunks.filter((c) => c.score >= WEAK_SCORE);
  if (strong.length === 0) return noContextAnswer();

  const context = strong
    .map(
      (c, i) =>
        `[${i + 1}] file=${c.filename} score=${c.score.toFixed(3)}\n${c.content}`
    )
    .join("\n\n");

  try {
    const openai = getOpenAI();
    const completion = await openai.chat.completions.create({
      model: chatModel(),
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content: `You are an internal company docs assistant. Answer ONLY using the provided context.
If the context is insufficient, say you don't know based on the uploaded documents.
Be concise. Do not invent policies. Mention source filenames when helpful.`,
        },
        {
          role: "user",
          content: `Context:\n${context}\n\nQuestion: ${question}`,
        },
      ],
    });

    const answer =
      completion.choices[0]?.message?.content?.trim() ||
      "I couldn’t generate an answer from the retrieved documents.";

    return {
      answer,
      citations: buildCitations(strong),
    };
  } catch (err) {
    mapOpenAIError(err);
  }
}

/**
 * Grounded answer generation from retrieved chunks.
 */
export async function generateAnswer(
  question: string,
  chunks: RetrievedChunk[]
): Promise<GenerateResult> {
  if (chunks.length === 0) return noContextAnswer();

  if (chatProvider() === "local") {
    return localGenerate(question, chunks);
  }

  try {
    return await openaiGenerate(question, chunks);
  } catch (err) {
    // Fall back so demos still work when OpenAI quota is exhausted
    console.warn("OpenAI chat failed; using local grounded fallback.", err);
    return localGenerate(question, chunks);
  }
}
