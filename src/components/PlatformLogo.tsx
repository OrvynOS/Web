/**
 * Logos of the third-party platforms Orvyn works with, in their own colours (files in
 * public/platforms). Unknown names render nothing, so callers can pass any venue id.
 */
export const PLATFORMS = {
  binance: { name: "Binance", src: "/platforms/binance.svg" },
  bnbchain: { name: "BNB Chain", src: "/platforms/bnbchain.svg" },
  pancakeswap: { name: "PancakeSwap", src: "/platforms/pancakeswap.png" },
  uniswap: { name: "Uniswap", src: "/platforms/uniswap.png" },
  fourmeme: { name: "four.meme", src: "/platforms/fourmeme.png" },
  flap: { name: "Flap", src: "/platforms/flap.svg" },
  orvyn: { name: "Orvyn", src: "/brand/orvyn-avatar.png" },
  aster: { name: "Aster", src: "/platforms/aster.png" },
  opinion: { name: "Opinion", src: "/platforms/opinion.png" },
  venus: { name: "Venus", src: "/platforms/venus.png" },
  morpho: { name: "Morpho", src: "/platforms/morpho.png" },
  base: { name: "Base", src: "/platforms/base.png" },
  ethereum: { name: "Ethereum", src: "/platforms/eth.png" },
  usdt: { name: "USDT", src: "/platforms/usdt.png" },
  usdc: { name: "USDC", src: "/platforms/usdc.png" },
} as const;

export type PlatformId = keyof typeof PLATFORMS;

const ALIASES: Record<string, PlatformId> = {
  "four.meme": "fourmeme",
  four_meme: "fourmeme",
  pancake: "pancakeswap",
  bsc: "bnbchain",
  bnb: "bnbchain",
  eth: "ethereum",
  "binance-wallet": "binance",
};

export function platformOf(id: string | null | undefined): PlatformId | null {
  if (!id) return null;
  const key = id.toLowerCase().replace(/\s+/g, "");
  if (key in PLATFORMS) return key as PlatformId;
  return ALIASES[key] ?? null;
}

/** A round platform logo; `label` also prints the platform's name next to it. */
export function PlatformLogo({ id, size = 18, label = false }: { id: string | null | undefined; size?: number; label?: boolean }) {
  const p = platformOf(id);
  if (!p) return label && id ? <span>{id}</span> : null;
  const { name, src } = PLATFORMS[p];
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={label ? "" : name} width={size} height={size} className="platform-logo" style={{ width: size, height: size }} />
  );
  return label ? (
    <span className="platform">
      {img}
      {name}
    </span>
  ) : (
    img
  );
}
