"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearSession, getToken, getUser } from "@/lib/auth";

const links = [
  { href: "/docs", label: "Documents" },
  { href: "/chat", label: "Chat" },
];

export function AppNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [authed, setAuthed] = useState(false);
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    setAuthed(Boolean(getToken()));
    setEmail(getUser()?.email ?? null);
  }, [pathname]);

  function logout() {
    clearSession();
    setAuthed(false);
    setEmail(null);
    router.push("/login");
  }

  return (
    <header className="nav">
      <div className="nav-inner">
        <Link href="/" className="brand">
          Company Docs <span>Q&amp;A</span>
        </Link>
        <nav className="nav-links" aria-label="Primary">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
          {authed ? (
            <>
              {email ? (
                <span className="hint" style={{ padding: "0 0.4rem" }}>
                  {email}
                </span>
              ) : null}
              <button
                type="button"
                className="btn btn-ghost"
                style={{ padding: "0.4rem 0.8rem", fontSize: "0.85rem" }}
                onClick={logout}
              >
                Log out
              </button>
            </>
          ) : (
            <Link
              href="/login"
              aria-current={pathname === "/login" ? "page" : undefined}
            >
              Login
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
