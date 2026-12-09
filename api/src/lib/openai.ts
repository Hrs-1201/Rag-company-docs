import OpenAI from "openai";
import { createHash } from "node:crypto";
import { HttpError } from "./errors.js";

let client: OpenAI | null = null;

export function embeddingProvider(): "openai" | "local" {
  const value = (process.env.EMBEDDING_PROVIDER ?? "openai").toLowerCase();
  return value === "local" ? "local" : "openai";
}

/** Defaults to local when embeddings are local, otherwise openai. */
export function chatProvider(): "openai" | "local" {
  const value = (process.env.CHAT_PROVIDER ?? "").toLowerCase();
  if (value === "local" || value === "openai") return value;
  return embeddingProvider() === "local" ? "local" : "openai";
}

export function getOpenAI() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey.includes("your-key-here")) {
    throw new HttpError(
      500,
      "OPENAI_API_KEY is missing. Add it to .env and restart the API."
    );
  }
  if (!client) {
    client = new OpenAI({ apiKey });
  }
  return client;
}

export function embeddingModel() {
  return process.env.OPENAI_EMBEDDING_MODEL ?? "text-embedding-3-small";
}

export function chatModel() {
  return process.env.OPENAI_CHAT_MODEL ?? "gpt-4o-mini";
}

/** Deterministic pseudo-embeddings for local/dev without OpenAI quota. */
function localEmbed(text: string, dims = 1536): number[] {
  const vec = new Array<number>(dims).fill(0);
  const tokens = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (const token of tokens) {
    const hash = createHash("sha256").update(token).digest();
    for (let i = 0; i < 8; i++) {
      const idx = hash.readUInt16BE((i * 2) % 30) % dims;
      const sign = hash[i] % 2 === 0 ? 1 : -1;
      vec[idx] += sign;
    }
  }
  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

export function mapOpenAIError(err: unknown): never {
  if (err && typeof err === "object") {
    const anyErr = err as {
      status?: number;
      code?: string;
      message?: string;
      error?: { message?: string; code?: string };
    };
    const message =
      anyErr.error?.message ?? anyErr.message ?? "OpenAI request failed";
    const status = anyErr.status ?? 502;
    if (status === 429) {
      throw new HttpError(
        502,
        "OpenAI quota exceeded. Add billing at platform.openai.com, or set EMBEDDING_PROVIDER=local and CHAT_PROVIDER=local in .env."
      );
    }
    if (status === 401) {
      throw new HttpError(502, "OpenAI API key is invalid. Check OPENAI_API_KEY.");
    }
    throw new HttpError(502, message);
  }
  throw new HttpError(502, "OpenAI request failed");
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];

  if (embeddingProvider() === "local") {
    return texts.map((t) => localEmbed(t));
  }

  try {
    const openai = getOpenAI();
    const response = await openai.embeddings.create({
      model: embeddingModel(),
      input: texts,
    });
    return response.data
      .sort((a, b) => a.index - b.index)
      .map((row) => row.embedding);
  } catch (err) {
    mapOpenAIError(err);
  }
}
