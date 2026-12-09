"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { login } from "@/lib/api";
import { setSession } from "@/lib/auth";
import styles from "./login.module.css";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("demo@company.com");
  const [password, setPassword] = useState("demo1234");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await login(email.trim(), password);
      setSession(data.token, data.user);
      router.push("/docs");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={`shell-main ${styles.wrap}`}>
      <div className={`${styles.panel} fade-up`}>
        <span className="badge">Demo ready</span>
        <h1>Welcome back</h1>
        <p className="hint">
          Sign in to upload documents and ask grounded questions.
        </p>

        <form className={styles.form} onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error ? (
            <p className="hint" role="alert" style={{ color: "var(--danger)" }}>
              {error}
            </p>
          ) : null}

          <div className={styles.actions}>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </div>
        </form>

        <div className={styles.demo}>
          Demo login: <code>demo@company.com</code> / <code>demo1234</code>
        </div>
      </div>
    </main>
  );
}
