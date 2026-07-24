import "../lib/env.js";
import { pool } from "./pool.js";
import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Copies sample company docs into UPLOAD_DIR for demo uploads.
 * Full ingest (chunk/embed) lands in the next implementation step.
 */
async function seed() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const sampleDir = path.resolve(__dirname, "../../../../db/seed/sample-docs");
  const uploadDir = path.resolve(
    process.env.UPLOAD_DIR ?? path.resolve(__dirname, "../../uploads"),
    "samples"
  );

  await mkdir(uploadDir, { recursive: true });

  const files = ["handbook.md", "faq.md", "policy.txt"];
  for (const file of files) {
    const dest = path.join(uploadDir, file);
    await copyFile(path.join(sampleDir, file), dest);
    console.log(`copied ${file} -> ${dest}`);
  }

  console.log("Sample docs ready. Demo login: demo@company.com / demo1234");
  await pool.end();
}

seed().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
