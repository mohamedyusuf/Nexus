import type { Metadata } from "next";
import { Geist, Newsreader } from "next/font/google";
import { LayoutShell } from "@/components/LayoutShell";
import { STRIP_EXT_ATTRS_SCRIPT } from "@/lib/strip-ext-script";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
});

export const metadata: Metadata = {
  title: "NEXUS TNA — Bank-Wide Talent Intelligence",
  description:
    "AI-powered CV analysis for Training Needs, Skills Gap, Career Development, and Bank-Wide Training Strategy.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: STRIP_EXT_ATTRS_SCRIPT }} />
      </head>
      <body className={`${geist.variable} ${newsreader.variable} antialiased`} suppressHydrationWarning>
        <LayoutShell>{children}</LayoutShell>
      </body>
    </html>
  );
}
