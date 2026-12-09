import type { Metadata } from "next";
import { Fraunces, Sora } from "next/font/google";
import { AppNav } from "@/components/AppNav";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  weight: ["500", "600", "700"],
});

const sora = Sora({
  subsets: ["latin"],
  variable: "--font-sora",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Company Docs Q&A",
  description: "Grounded answers from company documents with citations",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${sora.variable}`}>
      <body>
        <div className="shell">
          <AppNav />
          {children}
        </div>
      </body>
    </html>
  );
}
