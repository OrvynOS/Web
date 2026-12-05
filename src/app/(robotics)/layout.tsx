import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Schibsted_Grotesk } from "next/font/google";
import { ROBOTICS_URL } from "@/lib/hosts";
import "./robotics.css";

// Orvyn Robotics (robotics.orvyn.cash): its own page and bar, the same type and colours as Orvyn.
const sans = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

const DESCRIPTION = "Drones, robots and OrvynOS: machines with an Orvyn identity, a wallet and limits their owner sets. Concept designs from Orvyn's robotics and drone factory.";

export const metadata: Metadata = {
  metadataBase: new URL(ROBOTICS_URL),
  title: "Orvyn Robotics: drones, robots and OrvynOS",
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "Orvyn Robotics", url: "/", title: "Orvyn Robotics", description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: "Orvyn Robotics", description: DESCRIPTION },
};

export const viewport: Viewport = { themeColor: "#050608", colorScheme: "dark light" };

export default function RoboticsLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
