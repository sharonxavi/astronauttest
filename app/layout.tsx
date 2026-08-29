import type { Metadata } from "next";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const display = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

const mono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  display: "swap",
});

const TITLE = "ORBIT. One flight, from the pad to the dark and back";
const DESCRIPTION =
  "A scroll-driven account of a single mission: ignition, ascent, weightlessness, the unknown, and the long fall home.";
/**
 * Absolute base for the OG tags. Derived from the build environment so the
 * share card keeps working wherever this is published: GitHub Pages serves a
 * project site from `https://<owner>.github.io/<repo>`, and a user site or a
 * custom domain serves from the root.
 */
const SITE = (() => {
  const slug = process.env.GITHUB_REPOSITORY;
  if (!slug) return "https://orbit-mission-msn04.netlify.app";
  const [owner, repo] = slug.split("/");
  return repo.endsWith(".github.io")
    ? `https://${repo}`
    : `https://${owner}.github.io/${repo}`;
})();

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: "ORBIT",
  openGraph: {
    type: "website",
    url: SITE,
    siteName: "ORBIT",
    title: TITLE,
    description: DESCRIPTION,
    images: [
      {
        url: "/og.jpg",
        width: 1200,
        height: 630,
        alt: "An astronaut tumbling in weightlessness above the curve of the Earth.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og.jpg"],
  },
};

export const viewport = {
  themeColor: "#05060a",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${mono.variable} antialiased`}>
      <body className="grain bg-void text-star">
        {/* Keyboard users land here first; the page is otherwise one long scroll. */}
        <a
          href="#ignition"
          className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-6 focus-visible:top-6 focus-visible:z-[80] focus-visible:rounded-full focus-visible:bg-star focus-visible:px-5 focus-visible:py-3 focus-visible:text-sm focus-visible:font-medium focus-visible:text-void"
        >
          Skip to the mission
        </a>
        {children}
      </body>
    </html>
  );
}
