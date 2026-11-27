"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useWallet } from "@/lib/wallet";
import { AiProviderPicker, type AiChoice } from "@/components/AiProviderPicker";
import { PluginPicker, type PluginSelection } from "@/components/bliss/PluginPicker";
import { DEFAULT_TAX, TaxFields, taxError, type TaxValue } from "./TaxFields";
import { Avatar } from "@/components/Avatar";
import { PlatformLogo } from "@/components/PlatformLogo";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "orvyn.cash";

// four.meme token names are kept to 32 characters.
const AGENT_NAME_MAX = 32;

const SECTIONS = [
  { id: "token", title: "Token", hint: "Name, ticker, logo and public page" },
  { id: "brain", title: "Brain", hint: "Your AI provider and model" },
  { id: "agent", title: "Behaviour", hint: "Persona, strategy and limits for chat" },
  { id: "plugins", title: "Capabilities", hint: "What it can do with its funds" },
] as const;

function Section({ n, id, title, hint, children }: { n: number; id: string; title: string; hint: string; children: React.ReactNode }) {
  return (
    <section id={id} className="card cr-section">
      <div className="cr-section-head">
        <span className="cr-num">{String(n).padStart(2, "0")}</span>
        <div>
          <h2>{title}</h2>
          <p>{hint}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

const MAX_ICON_BYTES = 600_000;

/** Downscale an image to a data URI small enough to upload (four.meme hosts the token image). */
async function compressIcon(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  for (const size of [512, 384, 256, 192, 128]) {
    for (const quality of [0.85, 0.7, 0.5]) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d")!;
      const scale = Math.max(size / bitmap.width, size / bitmap.height);
      const w = bitmap.width * scale;
      const h = bitmap.height * scale;
      ctx.drawImage(bitmap, (size - w) / 2, (size - h) / 2, w, h);
      const uri = canvas.toDataURL("image/webp", quality);
      if (uri.length <= MAX_ICON_BYTES) return uri;
    }
  }
  throw new Error("Could not compress the logo enough. Try a simpler image.");
}

export default function CreateAgent() {
  const router = useRouter();
  const { accountId, signIn, busy } = useWallet();
  const [icon, setIcon] = useState<string | null>(null);
  const [ai, setAi] = useState<AiChoice | null>(null);
  const [plugins, setPlugins] = useState<PluginSelection[]>([]);
  const [tax, setTax] = useState<TaxValue>(DEFAULT_TAX);
  const [launchpad, setLaunchpad] = useState<"fourmeme" | "flap" | "none">("fourmeme");
  const [handle, setHandle] = useState("");
  const [handleEdited, setHandleEdited] = useState(false);
  const [handleStatus, setHandleStatus] = useState<{ available: boolean; reason: string | null } | null>(null);
  // Mirrors of the token fields, for the live preview.
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [description, setDescription] = useState("");

  // Suggest <ticker><4 digits> until the creator edits it; check availability as they type.
  function onTicker(value: string) {
    if (!handleEdited && value) {
      const suggestion = `${value.toLowerCase().replace(/[^a-z0-9]/g, "")}${Math.floor(1000 + Math.random() * 9000)}`;
      setHandle(suggestion);
      void checkHandle(suggestion);
    }
  }
  async function checkHandle(value: string) {
    if (!value) return setHandleStatus(null);
    const res = await fetch(`/api/handles/${encodeURIComponent(value)}`).catch(() => null);
    if (res?.ok) setHandleStatus(await res.json());
  }
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onIcon(file: File | undefined) {
    if (!file) return;
    try {
      setIcon(await compressIcon(file));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const text = (k: string) => String(f.get(k) ?? "").trim();
    const link = (k: string) => text(k) || null;
    if (!ai) {
      setError("Verify your AI provider key and pick a model first.");
      return;
    }
    const taxProblem = launchpad === "none" ? null : taxError(tax);
    if (taxProblem) {
      setError(taxProblem);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      // The form works without a wallet; creating needs one, since the agent belongs to it.
      if (!accountId) await signIn();
      const res = await fetch("/api/agents", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: text("name"),
          symbol: text("symbol").toUpperCase(),
          description: text("description"),
          icon,
          links: { website: link("website"), twitter: link("twitter"), telegram: link("telegram") },
          persona: text("persona"),
          strategy: text("strategy"),
          autopilotIntervalMin: Number(text("autopilotInterval")),
          rateLimitPerMinute: Number(text("rateLimit")),
          billingMode: text("billingMode"),
          handle: handle || undefined,
          plugins,
          minHoldingTokens: Number(text("minHolding")),
          chatMessagesPerHour: Number(text("chatPerHour")),
          tax: launchpad === "none" ? null : tax,
          launchpad,
          ai,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "could not create agent");
      router.push(`/agents/${data.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSubmitting(false);
    }
  }

  const done: Record<string, boolean> = {
    token: Boolean(name && symbol),
    brain: Boolean(ai),
    agent: true,
    plugins: plugins.length > 0,
  };

  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">Create an agent</p>
          <h1>New agent</h1>
          <p>This creates the agent&apos;s wallet on BNB Chain. Next you fund it with a little BNB, and it can launch its own tax token on four.meme or Flap (optional).</p>
        </div>
      </section>
      {!accountId && (
        <div className="card cr-note">
          <p>
            <b>No wallet connected yet.</b> Fill everything in now; you&apos;ll connect a wallet to verify your AI key and to create the agent, which it will own.
          </p>
          <button type="button" className="btn" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
            {busy ? "Connecting…" : "Connect wallet"}
          </button>
        </div>
      )}
      <div className="cr">
        <form id="create-agent" onSubmit={onSubmit} className="stack">
          <Section n={1} id="token" title="Token" hint="Name, ticker, logo and public page">
            <div className="row">
              <div className="field">
                <label htmlFor="name">Name</label>
                <input id="name" name="name" maxLength={AGENT_NAME_MAX} required placeholder="Atlas" onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="symbol">Ticker</label>
                <input
                  id="symbol"
                  name="symbol"
                  pattern="[A-Za-z0-9]{2,10}"
                  required
                  placeholder="ATLAS"
                  onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                  onBlur={(e) => onTicker(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="handle">Public page</label>
              <div className="input-affix">
                <input
                  id="handle"
                  name="handle"
                  value={handle}
                  placeholder="atlas1938"
                  maxLength={32}
                  onChange={(e) => {
                    const v = e.target.value.toLowerCase();
                    setHandle(v);
                    setHandleEdited(true);
                    void checkHandle(v);
                  }}
                />
                <span>.{ROOT}</span>
              </div>
              <span className={handleStatus && !handleStatus.available ? "error" : "faint"}>
                {handleStatus
                  ? handleStatus.available
                    ? "Available. Anyone can view this agent's public profile, activity and read API here."
                    : handleStatus.reason === "taken"
                      ? "Taken, pick another."
                      : handleStatus.reason
                  : "Leave empty to generate one from the ticker."}
              </span>
            </div>
            <div className="field">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                name="description"
                maxLength={500}
                placeholder="What the agent does, shown on four.meme and in wallets."
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="icon">Logo (compressed to 16 KB and stored on chain)</label>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {icon && <img src={icon} alt="" className="avatar lg" />}
                <input id="icon" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => onIcon(e.target.files?.[0])} />
              </div>
            </div>
            <div className="row">
              <div className="field">
                <label htmlFor="website">Website</label>
                <input id="website" name="website" type="url" placeholder="https://" />
              </div>
              <div className="field">
                <label htmlFor="twitter">X</label>
                <input id="twitter" name="twitter" type="url" placeholder="https://x.com/" />
              </div>
              <div className="field">
                <label htmlFor="telegram">Telegram</label>
                <input id="telegram" name="telegram" type="url" placeholder="https://t.me/" />
              </div>
            </div>
            <div className="field">
              <fieldset className="provider-grid">
                <legend>Launchpad</legend>
                {([
                  ["fourmeme", "four.meme"],
                  ["flap", "Flap"],
                  ["none", "No token yet"],
                ] as const).map(([id, name]) => (
                  <label key={id} className={`provider-tile${launchpad === id ? " selected" : ""}`}>
                    <input type="radio" name="launchpad" value={id} checked={launchpad === id} onChange={() => setLaunchpad(id)} />
                    {id === "none" ? (
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M8 12h8" />
                      </svg>
                    ) : (
                      <PlatformLogo id={id} size={20} />
                    )}
                    <span>{name}</span>
                  </label>
                ))}
              </fieldset>
              <span className="faint">
                {launchpad === "none"
                  ? "The agent goes live without a token: it earns from jobs, x402 and payments instead. You can launch a token later from its page."
                  : launchpad === "flap"
                    ? "Flap tax tokens charge the same tax on buys and sells for a year, at an address ending in 7777. No launch fee."
                    : "four.meme tax token, with a small launch fee."}
              </span>
            </div>
            {launchpad !== "none" && <TaxFields value={tax} onChange={setTax} />}
          </Section>

          <Section n={2} id="brain" title="Brain" hint="Your AI provider and model">
            <p className="muted" style={{ marginTop: 0 }}>
              Use Orvyn AI (every top model, paid with Orvyn credits) or bring your own key: Anthropic, OpenAI, Google Gemini, xAI, Mistral, DeepSeek, Groq,
              Cerebras, Together, Fireworks, or private, hardware-attested inference.
            </p>
            <AiProviderPicker value={ai} onChange={setAi} />
          </Section>

          <Section n={3} id="agent" title="Behaviour" hint="Persona, strategy, chat access and hosting">
            <div className="field">
              <label htmlFor="persona">Persona</label>
              <textarea id="persona" name="persona" maxLength={2000} placeholder="How the agent talks to holders." />
            </div>
            <div className="field">
              <label htmlFor="strategy">Strategy (for copilot)</label>
              <textarea
                id="strategy"
                name="strategy"
                maxLength={4000}
                placeholder="e.g. Trend-follow BTC on 4h perps; take small meme positions only in launches with rising holders; take profit at +40%."
              />
            </div>
            <div className="row">
              <div className="field">
                <label htmlFor="minHolding">Tokens needed to chat</label>
                <input id="minHolding" name="minHolding" type="number" min={0} step="any" defaultValue={1} />
              </div>
              <div className="field">
                <label htmlFor="chatPerHour">Chat messages per holder per hour</label>
                <input id="chatPerHour" name="chatPerHour" type="number" min={1} max={500} defaultValue={20} />
              </div>
              <div className="field">
                <label htmlFor="autopilotInterval">Copilot every (minutes)</label>
                <input id="autopilotInterval" name="autopilotInterval" type="number" min={1} max={180} defaultValue={60} />
              </div>
              <div className="field">
                <label htmlFor="rateLimit">Agent service limit (requests/min)</label>
                <input id="rateLimit" name="rateLimit" type="number" min={1} max={600} defaultValue={60} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="billingMode">Hosting subscription</label>
              <select id="billingMode" name="billingMode" defaultValue="manual">
                <option value="manual">I&apos;ll pay monthly (USDT, USDC, BNB or Binance Pay)</option>
                <option value="autopay">The agent pays its own bill from its treasury</option>
              </select>
              <span className="faint">
                Each agent runs on its own server. When the subscription lapses it is paused, and it resumes as soon as a payment lands.
              </span>
            </div>
            <p className="faint" style={{ margin: 0 }}>
              Copilot starts off. Turn it on from the agent page once the token is live and you&apos;ve reviewed the limits.
            </p>
          </Section>

          <Section n={4} id="plugins" title="Capabilities" hint="Bliss plugins: what it can do with its funds">
            <PluginPicker value={plugins} onChange={setPlugins} />
          </Section>

          {error && <p className="error">{error}</p>}
          <button className="btn btn-primary btn-lg" type="submit" disabled={submitting}>
            {submitting ? (accountId ? "Creating wallets…" : "Connecting…") : accountId ? "Create agent" : "Connect wallet and create"}
          </button>
        </form>

        <aside className="cr-side">
          <div className="card cr-preview">
            <p className="eyebrow" style={{ marginBottom: 12 }}>
              Preview
            </p>
            <div className="agent-card" style={{ gap: 12 }}>
              <div className="agent-head">
                <Avatar icon={icon} symbol={symbol || "??"} />
                <div className="agent-title">
                  <b>{name || "Your agent"}</b>
                  <span>${symbol || "TICKER"}</span>
                </div>
                <span className="badge status awaiting_funds">Needs funding</span>
              </div>
              <p className="agent-desc">{description || "What the agent does, shown on its page, on four.meme and in wallets."}</p>
              <div className="agent-tags">
                {ai && <span className="chip">{ai.model}</span>}
                {plugins.length ? (
                  <span className="chip accent">
                    {plugins.length} plugin{plugins.length > 1 ? "s" : ""}
                  </span>
                ) : (
                  <span className="chip">Chat &amp; data</span>
                )}
              </div>
            </div>
            <dl className="kv" style={{ marginTop: 16 }}>
              <div>
                <dt>Public page</dt>
                <dd className="mono">{handle ? `${handle}.${ROOT}` : "—"}</dd>
              </div>
              <div>
                <dt>To launch</dt>
                <dd>{launchpad === "none" ? "nothing: no token" : launchpad === "flap" ? "about 0.02 BNB (gas and reserve) on Flap" : "about 0.03 BNB on four.meme"}</dd>
              </div>
              <div>
                <dt>Token tax</dt>
                <dd>{launchpad === "none" ? "no token" : <>{tax.feeRate}% · {(tax.feeRate * tax.recipientRate) / 100}% to the agent</>}</dd>
              </div>
              <div>
                <dt>Hosting</dt>
                <dd>3 days free, then $20/mo</dd>
              </div>
            </dl>
          </div>
          <div className="card cr-hide-sm">
            <ol className="cr-steps">
              {SECTIONS.map((sec) => (
                <li key={sec.id} className={done[sec.id] ? "done" : undefined}>
                  <a href={`#${sec.id}`}>
                    <i aria-hidden="true" /> {sec.title}
                  </a>
                </li>
              ))}
            </ol>
            <button className="btn btn-primary btn-block" type="submit" form="create-agent" disabled={submitting} style={{ marginTop: 12 }}>
              {submitting ? (accountId ? "Creating wallets…" : "Connecting…") : accountId ? "Create agent" : "Connect wallet and create"}
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}
