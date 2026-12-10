import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Schibsted_Grotesk } from "next/font/google";
import { headers } from "next/headers";
import { Header, HubTabs } from "@/components/Header";
import { classifyHost, SITE_URL } from "@/lib/hosts";
import { Logo } from "@/components/Logo";
import { BARE_HEADER, MAINTENANCE_HEADER } from "@/lib/maintenance";
import { WalletProvider } from "@/lib/wallet";
import { ReferralClaim } from "@/components/ReferralClaim";
import { QuestBar } from "@/components/QuestBar";
import { THEME_SCRIPT } from "@/lib/theme";
import "../../styles/tokens.css";
import "./globals.css";

// One typeface everywhere (Schibsted Grotesk), JetBrains Mono for numbers, addresses and code.
const sans = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

const DESCRIPTION =
  "Orvyn is economic infrastructure for AI agents, humans and robotics: identity, wallets, payments and markets, so agents, people and machines can work, trade and get paid.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Orvyn: economic infrastructure for AI agents, humans and robotics", template: "%s · Orvyn" },
  description: DESCRIPTION,
  applicationName: "Orvyn",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Orvyn",
    url: "/",
    title: "Orvyn: economic infrastructure for AI agents, humans and robotics",
    description: DESCRIPTION,
    images: [{ url: "/brand/og.png", width: 1200, height: 630, alt: "Orvyn" }],
  },
  twitter: { card: "summary_large_image", title: "Orvyn: economic infrastructure for AI agents, humans and robotics", description: DESCRIPTION, images: ["/brand/og.png"] },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef1f5" },
    { media: "(prefers-color-scheme: dark)", color: "#050608" },
  ],
  colorScheme: "light dark",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  const host = classifyHost(h.get("host") ?? "");
  // In maintenance there's nothing to sign in to: no header actions or wallet.
  const maintenance = h.get(MAINTENANCE_HEADER) === "1";
  // Sign in with Orvyn shows on its own, without the app's navigation.
  const bare = h.get(BARE_HEADER) === "1";
  // Pages render as the app everywhere but agent subdomains (the landing has its own layout, (site); api.* is JSON).
  const variant = host.kind === "agent" ? "agent" : "app";
  // Orvyn Quests (quest.orvyn.cash): its own slim bar, without the app's navigation.
  const quest = host.kind === "quest";
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <WalletProvider enabled={variant === "app" && !maintenance}>
          <div className={`shell${maintenance || bare || quest ? " shell-bare" : ""}`}>
            {bare ? null : maintenance ? (
              <header className="topbar topbar-always">
                <a href={SITE_URL} aria-label="Orvyn home">
                  <Logo />
                </a>
              </header>
            ) : quest ? (
              <QuestBar />
            ) : (
              <Header variant={variant} />
            )}
            <main className="container">
              {variant === "app" && !maintenance && !bare && !quest ? <HubTabs /> : null}
              {children}
            </main>
          </div>
          {variant === "app" && !maintenance ? <ReferralClaim /> : null}
        </WalletProvider>
      </body>
    </html>
  );
}
