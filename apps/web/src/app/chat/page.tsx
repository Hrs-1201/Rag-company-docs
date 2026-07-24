"use client";

import { FormEvent, useState } from "react";
import { askChat, type Citation } from "@/lib/api";
import { useRequireAuth } from "@/lib/useRequireAuth";
import styles from "./chat.module.css";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
};

const starter: Message[] = [
  {
    id: "a1",
    role: "assistant",
    content:
      "Ask about leave, expenses, MFA, or travel policy. Answers are grounded in your uploaded docs with citations.",
  },
];

export default function ChatPage() {
  const ready = useRequireAuth();
  const [messages, setMessages] = useState<Message[]>(starter);
  const [question, setQuestion] = useState("");
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q || loading) return;

    setError(null);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", content: q },
    ]);
    setQuestion("");
    setLoading(true);

    try {
      const data = await askChat(q, sessionId);
      setSessionId(data.sessionId);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.answer,
          citations: data.citations,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat request failed");
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content:
            "Sorry — I couldn’t answer that just now. Check the API is running and try again.",
        },
      ]);
    } finally {
      setLoading(false);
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
    <main className={`shell-main ${styles.layout}`}>
      <div className={`${styles.header} fade-up`}>
        <h1>Chat</h1>
        <p className="hint">
          Grounded Q&amp;A with citations (filename + snippet).
        </p>
      </div>

      <section className={`${styles.thread} fade-up-delay`} aria-live="polite">
        {messages.map((m) => (
          <article
            key={m.id}
            className={`${styles.bubble} ${
              m.role === "user" ? styles.user : styles.assistant
            }`}
          >
            <p style={{ whiteSpace: "pre-wrap" }}>{m.content}</p>
            {m.citations?.length ? (
              <div className={styles.citations}>
                {m.citations.map((c) => (
                  <div
                    key={`${c.documentId}-${c.snippet}`}
                    className={styles.citation}
                  >
                    <strong>{c.filename}</strong>
                    {c.snippet}
                  </div>
                ))}
              </div>
            ) : null}
          </article>
        ))}
        {loading ? (
          <article className={`${styles.bubble} ${styles.assistant}`}>
            Retrieving sources…
          </article>
        ) : null}
      </section>

      {error ? (
        <p className="hint" role="alert" style={{ color: "var(--danger)" }}>
          {error}
        </p>
      ) : null}

      <form className={`${styles.composer} fade-up-delay-2`} onSubmit={onSubmit}>
        <textarea
          rows={2}
          placeholder="e.g. How many days of annual leave do we get?"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          aria-label="Question"
        />
        <button
          className="btn btn-primary"
          type="submit"
          disabled={loading || !question.trim()}
        >
          {loading ? "Asking…" : "Ask"}
        </button>
      </form>
    </main>
  );
}
