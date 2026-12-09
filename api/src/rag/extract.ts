import { readFile } from "node:fs/promises";
import path from "node:path";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { HttpError } from "../lib/errors.js";

async function extractPdfText(buffer: Buffer): Promise<string> {
  const loadingTask = getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
  });
  const doc = await loadingTask.promise;
  const pages: string[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const line = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (line) pages.push(line);
  }

  return pages.join("\n").trim();
}

export async function extractText(
  storagePath: string,
  mimeType: string
): Promise<string> {
  const ext = path.extname(storagePath).toLowerCase();
  const buffer = await readFile(storagePath);

  if (ext === ".pdf" || mimeType === "application/pdf") {
    let text = "";
    try {
      text = (await extractPdfText(buffer)).replace(/\u0000/g, "").trim();
    } catch (err) {
      console.error("PDF extract failed", err);
      throw new HttpError(400, "Could not extract text from PDF.");
    }
    if (!text) {
      throw new HttpError(
        400,
        "Could not extract text from PDF (empty or image-only)."
      );
    }
    return text;
  }

  const text = buffer.toString("utf8").replace(/\u0000/g, "").trim();
  if (!text) {
    throw new HttpError(400, "Document is empty.");
  }
  return text;
}

/**
 * Simple overlapping character chunks — good enough for MVP retrieval.
 */
export function chunkText(
  text: string,
  chunkSize = 900,
  overlap = 150
): string[] {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!normalized) return [];

  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    let end = Math.min(start + chunkSize, normalized.length);

    if (end < normalized.length) {
      const slice = normalized.slice(start, end);
      const breakAt = Math.max(
        slice.lastIndexOf("\n\n"),
        slice.lastIndexOf(". "),
        slice.lastIndexOf("\n")
      );
      if (breakAt > chunkSize * 0.4) {
        end = start + breakAt + 1;
      }
    }

    const piece = normalized.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= normalized.length) break;
    start = Math.max(0, end - overlap);
  }

  return chunks;
}
