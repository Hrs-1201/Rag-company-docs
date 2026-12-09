import Link from "next/link";
import styles from "./home.module.css";

export default function Home() {
  return (
    <main className={styles.hero}>
      <div className="fade-up">
        <h1 className={styles["brand-lockup"]}>
          Company Docs <em>Q&amp;A</em>
        </h1>
        <p className={styles.headline}>
          Ask company policy once. Get the answer with the source.
        </p>
        <p className={styles.support}>
          Upload handbooks, FAQs, and policies — then chat with grounded
          answers that cite the exact document snippet.
        </p>
        <div className={`${styles.ctas} fade-up-delay`}>
          <Link href="/login" className="btn btn-primary">
            Sign in to start
          </Link>
          <Link href="/docs" className="btn btn-ghost">
            View documents
          </Link>
        </div>
      </div>

      <div className={`${styles.visual} fade-up-delay-2`} aria-hidden>
        <div className={styles["doc-stack"]}>
          <article className={styles.sheet}>
            <strong>Employee Handbook</strong>
            <p>25 days leave · core hours 10:00–16:00</p>
            <div className={`${styles.line} ${styles.mid}`} />
            <div className={`${styles.line} ${styles.short}`} />
          </article>
          <article className={styles.sheet}>
            <strong>Internal FAQ</strong>
            <p>Travel expenses · benefits · password reset</p>
            <div className={styles.line} />
            <div className={`${styles.line} ${styles.short}`} />
          </article>
          <article className={styles.sheet}>
            <strong>Security Policy</strong>
            <p>MFA required · report incidents within 1 hour</p>
            <div className={`${styles.line} ${styles.mid}`} />
          </article>
        </div>
      </div>
    </main>
  );
}
