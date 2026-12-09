"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ApiError,
  listDocuments,
  uploadDocument,
  type DocumentRow,
} from "@/lib/api";
import { useRequireAuth } from "@/lib/useRequireAuth";
import styles from "./docs.module.css";

function statusBadge(status: DocumentRow["status"]) {
  if (status === "ready") return <span className="badge ok">ready</span>;
  if (status === "processing") return <span className="badge">processing</span>;
  if (status === "failed") return <span className="badge warn">failed</span>;
  return <span className="badge muted">pending</span>;
}

export default function DocsPage() {
  const ready = useRequireAuth();
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const refresh = useCallback(async () => {
    setLoadingList(true);
    setError(null);
    try {
      const data = await listDocuments();
      setDocs(data.documents);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load documents");
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (ready) {
      void refresh();
    }
  }, [ready, refresh]);

  function pickFile(next: File | null) {
    setFile(next);
    setMessage(null);
    setError(null);
  }

  async function onUpload() {
    if (!file || uploading) return;
    setUploading(true);
    setError(null);
    setMessage("Uploading and ingesting…");
    try {
      const { document } = await uploadDocument(file);
      setMessage(
        document.status === "ready"
          ? `Ingested “${document.filename}” · ${document.chunkCount} chunks`
          : `Uploaded “${document.filename}” · status: ${document.status}`
      );
      setFile(null);
      await refresh();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Upload failed";
      setError(msg);
      setMessage(null);
      await refresh();
    } finally {
      setUploading(false);
    }
  }

  if (!ready) {
    return (
      <main className="shell-main">
        <p className="hint">Checking session…</p>
      </main>
    );
  }

  return (
    <main className="shell-main">
      <div className={`${styles.header} fade-up`}>
        <div>
          <h1>Documents</h1>
          <p className="hint">
            Upload PDF, Markdown, or TXT. Files are chunked and embedded for chat.
          </p>
        </div>
        <Link href="/chat" className="btn btn-primary">
          Ask a question
        </Link>
      </div>

      <div className={`${styles.grid} fade-up-delay`}>
        <section className={styles.panel} aria-labelledby="upload-title">
          <h2 id="upload-title">Upload</h2>
          <p className="hint">Accepted: .pdf, .md, .txt (max 12MB)</p>

          <div
            className={`${styles.drop} ${dragActive ? styles.dropActive : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const next = e.dataTransfer.files?.[0] ?? null;
              pickFile(next);
            }}
          >
            <strong>Drop a file here</strong>
            <span className="hint">or click to choose from your computer</span>
            <input
              className={styles.fileInput}
              type="file"
              accept=".pdf,.md,.txt,.markdown,text/plain,text/markdown,application/pdf"
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
              aria-label="Choose document file"
            />
          </div>

          {file ? (
            <p className="hint" style={{ marginTop: "0.9rem" }}>
              Selected: <strong>{file.name}</strong>
            </p>
          ) : null}
          {message ? (
            <p
              className="hint"
              style={{ marginTop: "0.45rem", color: "var(--teal-deep)" }}
            >
              {message}
            </p>
          ) : null}
          {error ? (
            <p
              className="hint"
              role="alert"
              style={{ marginTop: "0.45rem", color: "var(--danger)" }}
            >
              {error}
            </p>
          ) : null}

          <div style={{ marginTop: "1rem" }}>
            <button
              className="btn btn-primary"
              type="button"
              disabled={!file || uploading}
              onClick={() => void onUpload()}
            >
              {uploading ? "Ingesting…" : "Upload & ingest"}
            </button>
          </div>
        </section>

        <section className={styles.panel} aria-labelledby="list-title">
          <h2 id="list-title">Library</h2>
          <p className="hint">Your uploaded documents and ingest status.</p>
          {loadingList ? (
            <p className={styles.empty}>Loading…</p>
          ) : docs.length === 0 ? (
            <p className={styles.empty}>
              No documents yet. Upload a sample from{" "}
              <code>db/seed/sample-docs/</code>.
            </p>
          ) : (
            <ul className={styles.list}>
              {docs.map((doc) => (
                <li key={doc.id} className={styles.item}>
                  <div>
                    <h3>{doc.title}</h3>
                    <p>
                      {doc.filename}
                      {doc.chunkCount > 0 ? ` · ${doc.chunkCount} chunks` : ""}
                    </p>
                  </div>
                  {statusBadge(doc.status)}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
