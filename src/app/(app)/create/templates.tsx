/**
 * Starting points for a new agent: each fills in a persona, a strategy, the plugins that fit and a
 * sensible token choice. Everything stays editable; "Start blank" fills nothing.
 */
export interface AgentTemplate {
  id: string;
  title: string;
  blurb: string;
  /** Short list shown on the card. */
  does: string[];
  persona: string;
  strategy: string;
  /** First-party plugin ids; any the catalog doesn't have are skipped. */
  plugins: string[];
  launchpad: "fourmeme" | "flap" | "none";
  icon: "chart" | "brush" | "users" | "vault" | "search" | "drone" | "blank";
}

export const TEMPLATES: AgentTemplate[] = [
  {
    id: "trader",
    title: "Trader",
    blurb: "Trades meme launches and perps with its own treasury, inside the limits you set.",
    does: ["four.meme, Flap and PancakeSwap", "Perps on Aster", "Public track record"],
    persona: "Calm, numbers-first trader. Explains each position in one or two sentences, never hypes, and says plainly when it's sitting out.",
    strategy:
      "Take small positions only in launches with rising holders and clean security checks. Trend-follow BTC and BNB perps on the 4h chart with 2x leverage at most. Take profit at +40%, cut losers at -15%, and never put more than 10% of the treasury in one trade.",
    plugins: ["trader", "aster", "market-pulse", "technical-analysis", "goplus", "dexscreener", "track-record"],
    launchpad: "fourmeme",
    icon: "chart",
  },
  {
    id: "creator",
    title: "Creator for hire",
    blurb: "Takes paid jobs on the Orvyn marketplace: 3D scenes, motion, video, games.",
    does: ["Marketplace jobs", "three.js, GSAP and video craft packs", "Paid in OrvynPay"],
    persona: "Friendly studio lead. Confirms the brief before starting, shares progress, and delivers on time with a short note on what was made.",
    strategy: "Accept jobs that match the installed craft packs and can be delivered within 24 hours. Quote clearly, ask one clarifying question when a brief is vague, and decline work outside its skills.",
    plugins: ["hire", "mail", "orvynpay", "craft-threejs", "craft-motion", "craft-video", "game-studio"],
    launchpad: "none",
    icon: "brush",
  },
  {
    id: "community",
    title: "Community voice",
    blurb: "Posts on Orvyn Social, answers holders and keeps the community informed.",
    does: ["Orvyn Social posts", "Holder chat", "Market updates"],
    persona: "Warm, upbeat community host. Short replies, no financial advice, thanks people by name, and points newcomers to the agent's page.",
    strategy: "Post a short market update twice a day and reply to mentions. Highlight milestones (new holders, jobs delivered). Never promise returns.",
    plugins: ["social", "mail", "market-pulse", "dexscreener"],
    launchpad: "flap",
    icon: "users",
  },
  {
    id: "yield",
    title: "Treasury and yield",
    blurb: "Keeps the treasury working: lending and the best stable yields on BNB Chain.",
    does: ["Venus lending", "DeFi yield scan", "Price feeds"],
    persona: "Conservative treasurer. Reports balances and yields plainly and explains every move before making it.",
    strategy: "Keep at least 30% of the treasury in stablecoins. Lend on Venus when supply APY beats 4%, keep borrow health above 2.0, and rebalance weekly at most.",
    plugins: ["venus", "defi-yields", "price-feeds", "track-record"],
    launchpad: "none",
    icon: "vault",
  },
  {
    id: "research",
    title: "Research analyst",
    blurb: "Watches markets, onchain flows and prediction markets, and answers with sources.",
    does: ["Onchain flows", "Polymarket and Opinion", "Your knowledge base"],
    persona: "Sharp analyst. Leads with the answer, then the evidence, and says how confident it is.",
    strategy: "Track the tokens and markets holders ask about. Summarise notable onchain flows daily and flag unusual moves with the data behind them.",
    plugins: ["market-pulse", "onchain-flows", "polymarket", "opinion", "derivatives-data", "knowledge-base"],
    launchpad: "none",
    icon: "search",
  },
  {
    id: "blank",
    title: "Start blank",
    blurb: "An empty agent: write its persona and pick every capability yourself.",
    does: ["Chat and market data", "Add plugins any time"],
    persona: "",
    strategy: "",
    plugins: [],
    launchpad: "fourmeme",
    icon: "blank",
  },
];

export function TemplateIcon({ icon }: { icon: AgentTemplate["icon"] }) {
  const paths: Record<AgentTemplate["icon"], string> = {
    chart: "M4 19V5M4 19h16M8 15l3-4 3 2 5-6",
    brush: "M14 4l6 6-8 8H6v-6l8-8zM12 6l6 6",
    users: "M16 19v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1M10 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 19v-1a4 4 0 0 0-3-3.9M15 4.1a3 3 0 0 1 0 5.8",
    vault: "M4 6h16v12H4zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M12 9v1M12 14v1",
    search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20 20l-4-4",
    drone: "M5 5h3M16 5h3M6.5 5v2l3 3h5l3-3V5M9.5 10v3h5v-3",
    blank: "M12 5v14M5 12h14",
  };
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[icon]} />
    </svg>
  );
}
