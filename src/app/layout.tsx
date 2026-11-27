import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { SkipLink } from "@/components/skip-link";
import "./globals.css";

const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-inter",
  weight: "400 700",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ArabTesters | Crowdtesting Platform",
  description: "Explore the ArabTesters crowdtesting workspace for testers, companies, team leaders, and admins.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <SkipLink />
        {children}
      </body>
    </html>
  );
}

