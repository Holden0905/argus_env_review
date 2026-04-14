import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Argus ENV Review",
  description: "Environmental review module",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <header className="bg-zinc-900 text-zinc-100">
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-8 py-4">
            <Link href="/" className="text-base font-semibold tracking-tight">
              Argus ENV Review
            </Link>
            <nav className="flex items-center gap-6 text-sm">
              <Link href="/reviews" className="text-zinc-300 hover:text-white">
                Reviews
              </Link>
              <Link href="/reviews/new" className="text-zinc-300 hover:text-white">
                New Review
              </Link>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
