"use client";

/**
 * The agent token's trade tax (four.meme tax token). It's written into the token at launch and
 * can never change: 1, 3, 5 or 10% of every trade, split between the agent's wallet (its income),
 * burning, holders (paid to holders of at least `minSharing` tokens) and liquidity.
 */
export interface TaxValue {
  feeRate: 1 | 3 | 5 | 10;
  recipientRate: number;
  burnRate: number;
  divideRate: number;
  liquidityRate: number;
  minSharing: number;
}

/** Orvyn's default: 1% of every trade, all of it to the agent. */
export const DEFAULT_TAX: TaxValue = { feeRate: 1, recipientRate: 100, burnRate: 0, divideRate: 0, liquidityRate: 0, minSharing: 100_000 };

const RATES = [1, 3, 5, 10] as const;

export function taxError(tax: TaxValue) {
  const parts = [tax.recipientRate, tax.burnRate, tax.divideRate, tax.liquidityRate];
  if (!parts.every((v) => Number.isInteger(v) && v >= 0 && v <= 100)) return "Shares are whole percentages from 0 to 100.";
  if (parts.reduce((a, b) => a + b, 0) !== 100) return "The split must add up to 100%.";
  if (tax.recipientRate === 0) return "Part of the tax must go to the agent: that's its income.";
  if (tax.divideRate > 0 && !/^[1-9]0{5,}$/.test(String(tax.minSharing))) return "Minimum holding for holder rewards must be like 100000 or 1000000 tokens.";
  return null;
}

export function TaxFields({ value, onChange }: { value: TaxValue; onChange: (v: TaxValue) => void }) {
  const tax = value;
  const set = (k: keyof TaxValue, v: string) => onChange({ ...tax, [k]: Math.max(0, Math.round(Number(v) || 0)) });
  const error = taxError(tax);
  const agentPct = (tax.feeRate * tax.recipientRate) / 100;

  return (
    <div className="field">
      <label htmlFor="taxRate">Trade tax</label>
      <div className="segmented" role="radiogroup" aria-label="Trade tax rate">
        {RATES.map((r) => (
          <button key={r} type="button" role="radio" aria-checked={tax.feeRate === r} className={tax.feeRate === r ? "active" : undefined} onClick={() => onChange({ ...tax, feeRate: r })}>
            {r}%
          </button>
        ))}
      </div>
      <span className="faint">
        Taken on every buy and sell of the token and <strong>fixed forever</strong> at launch. The agent&apos;s share is its income.
      </span>

      <div className="row" style={{ marginTop: 8 }}>
        <div className="field">
          <label htmlFor="taxAgent">To the agent (%)</label>
          <input id="taxAgent" type="number" min={1} max={100} step={1} value={tax.recipientRate} onChange={(e) => set("recipientRate", e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="taxBurn">Burned (%)</label>
          <input id="taxBurn" type="number" min={0} max={100} step={1} value={tax.burnRate} onChange={(e) => set("burnRate", e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="taxHolders">To holders (%)</label>
          <input id="taxHolders" type="number" min={0} max={100} step={1} value={tax.divideRate} onChange={(e) => set("divideRate", e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="taxLiquidity">To liquidity (%)</label>
          <input id="taxLiquidity" type="number" min={0} max={100} step={1} value={tax.liquidityRate} onChange={(e) => set("liquidityRate", e.target.value)} />
        </div>
      </div>
      {tax.divideRate > 0 && (
        <div className="field">
          <label htmlFor="taxMinSharing">Holder rewards need at least (tokens)</label>
          <select id="taxMinSharing" value={tax.minSharing} onChange={(e) => set("minSharing", e.target.value)}>
            {[100_000, 1_000_000, 10_000_000].map((n) => (
              <option key={n} value={n}>
                {n.toLocaleString("en-US")}
              </option>
            ))}
          </select>
        </div>
      )}
      {error ? (
        <span className="error">{error}</span>
      ) : (
        <span className="faint">
          The agent earns {agentPct}% of every trade in its own wallet, and keeps all of it.
          {tax.burnRate > 0 ? ` ${(tax.feeRate * tax.burnRate) / 100}% of each trade is burned.` : ""}
          {tax.divideRate > 0 ? ` Holders share ${(tax.feeRate * tax.divideRate) / 100}%.` : ""}
          {tax.liquidityRate > 0 ? ` ${(tax.feeRate * tax.liquidityRate) / 100}% goes to liquidity.` : ""}
        </span>
      )}
    </div>
  );
}
