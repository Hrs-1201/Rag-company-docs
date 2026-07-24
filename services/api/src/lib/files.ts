import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function uploadRoot() {
  const configured = process.env.UPLOAD_DIR ?? "./uploads";
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(__dirname, "../../", configured);
}

export async function ensureUploadDir(...parts: string[]) {
  const dir = path.join(uploadRoot(), ...parts);
  await mkdir(dir, { recursive: true });
  return dir;
}

export const ALLOWED_EXTENSIONS = new Set([".pdf", ".md", ".txt", ".markdown"]);

export function mimeForFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".md" || ext === ".markdown") return "text/markdown";
  return "text/plain";
}

export function isAllowedUpload(filename: string, _mime?: string) {
  const ext = path.extname(filename).toLowerCase();
  // Extension is the source of truth — browsers often send application/octet-stream.
  return ALLOWED_EXTENSIONS.has(ext);
}
