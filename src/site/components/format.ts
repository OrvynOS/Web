export const usd = (n: number | null | undefined, digits = 2) =>
  n == null ? "—" : n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: digits });

const SUBSCRIPT = "₀₁₂₃₄₅₆₇₈₉";

/**
 * Small numbers with their leading zeros counted, the way DEX screeners show meme prices:
 * 0.000006875 → 0.0₅6875. Above 0.001 it's plain, with `digits` significant digits.
 */
export const small = (n: number, digits = 4) => {
  if (n === 0 || !Number.isFinite(n)) return "0";
  if (Math.abs(n) >= 0.001) return n.toLocaleString("en-US", { maximumSignificantDigits: digits });
  const [mantissa, exp] = Math.abs(n).toExponential(digits - 1).split("e");
  const zeros = -Number(exp) - 1;
  const sig = mantissa.replace(".", "").replace(/0+$/, "");
  return `${n < 0 ? "-" : ""}0.0${String(zeros).split("").map((d) => SUBSCRIPT[Number(d)]).join("")}${sig}`;
};

/** Token prices: 4 significant digits; tiny meme prices with their zeros counted ($0.0₅6875). */
export const priceUsd = (n: number | null | undefined) => (n == null ? "—" : n >= 1 ? usd(n, 2) : `$${small(n)}`);


export const compactUsd = (n: number | null | undefined) =>
  n == null ? "—" : n.toLocaleString("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 });

export const num = (n: number | null | undefined, digits = 4) =>
  n == null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: digits });

export const pct = (ratio: number | null | undefined) =>
  ratio == null ? "—" : `${ratio >= 0 ? "+" : ""}${(ratio * 100).toFixed(2)}%`;

export const ago = (ms: number) => {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
};

export const short = (s: string, head = 8, tail = 6) => (s.length > head + tail + 1 ? `${s.slice(0, head)}…${s.slice(-tail)}` : s);
