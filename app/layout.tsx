import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Atkinson Hyperlegible is drawn so that l, I, 1, O and 0 can't be confused,
// which is exactly how look-alike links fool people.
const sans = localFont({
  src: "./fonts/atkinson/AtkinsonHyperlegibleNext.woff2",
  weight: "200 800",
  variable: "--font-sans",
  display: "swap",
});

const mono = localFont({
  src: "./fonts/atkinson/AtkinsonHyperlegibleMono.woff2",
  weight: "200 800",
  variable: "--font-mono",
  display: "swap",
});

const description =
  "Paste a link to see which site it really leads to, and whether it is known for phishing or malware.";

export const metadata: Metadata = {
  metadataBase: new URL("https://phishfinder.nsisong.com"),
  title: "PhishFinder: check a link before you open it",
  description,
  openGraph: { title: "See what’s under a link before you open it", description, type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#d5e6ea" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
