"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useWallet } from "@/lib/wallet";
import type { AiChoice } from "@/components/AiProviderPicker";
import { CapabilityPicker, incomeShare, withChoices, type Choice } from "@/components/capabilities/CapabilityPicker";
import type { CatalogEntry } from "@/components/capabilities/types";
import { DEFAULT_TAX, TaxFields, taxError, type TaxValue } from "./TaxFields";
import { Avatar } from "@/components/Avatar";
import { PlatformLogo } from "@/components/PlatformLogo";
import { BrainStep } from "./BrainStep";
import { TEMPLATES, TemplateIcon } from "./templates";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "orvyn.cash";
// four.meme token names are kept to 32 characters.
const AGENT_NAME_MAX = 32;
const MAX_ICON_BYTES = 600_000;
const DRAFT_KEY = "orvyn.create.draft";

const STEPS = [
  { id: "start", title: "Start", hint: "What the agent is for" },
  { id: "identity", title: "Identity", hint: "Name, ticker, logo and page" },
  { id: "token", title: "Token", hint: "Launch a token, or not yet" },
  { id: "brain", title: "Brain", hint: "The AI it thinks with" },
  { id: "behaviour", title: "Behaviour", hint: "Persona, strategy and limits" },
  { id: "capabilities", title: "Capabilities", hint: "What it can do" },
  { id: "review", title: "Review", hint: "Check and create" },
] as const;
type StepId = (typeof STEPS)[number]["id"];

type Launchpad = "fourmeme" | "flap" | "orvyn" | "none";
/** four.meme and Flap tax tokens launch from the agent's wallet; Orvyn's from your Agentic Wallet. */
const taxed = (lp: Launchpad) => lp === "fourmeme" || lp === "flap";

interface Draft {
  template: string | null;
  name: string;
  symbol: string;
  handle: string;
  handleEdited: boolean;
  description: string;
  icon: string | null;
  website: string;
  twitter: string;
  telegram: string;
  launchpad: Launchpad;
  tax: TaxValue;
  persona: string;
  strategy: string;
  minHolding: number;
  chatPerHour: number;
  autopilotInterval: number;
  rateLimit: number;
  billingMode: "manual" | "autopay";
  /** Changes to what every new agent starts with. */
  choices: Choice[];
}

const EMPTY: Draft = {
  template: null,
  name: "",
  symbol: "",
  handle: "",
  handleEdited: false,
  description: "",
  icon: null,
  website: "",
  twitter: "",
  telegram: "",
  launchpad: "fourmeme",
  tax: DEFAULT_TAX,
  persona: "",
  strategy: "",
  minHolding: 1,
  chatPerHour: 20,
  autopilotInterval: 60,
  rateLimit: 60,
  billingMode: "manual",
  choices: [],
};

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
  throw new Error("Couldn't shrink the logo enough. Try a simpler image.");
}

function readDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<Draft>) } : null;
  } catch {
    return null;
  }
}

const isUrl = (v: string) => !v || /^https?:\/\/\S+\.\S+/.test(v);

export default function CreateAgent() {
  const [launcherOn, setLauncherOn] = useState(false);
  useEffect(() => {
    fetch("/api/launch").then((r) => r.json()).then((v: { active?: boolean }) => setLauncherOn(!!v.active)).catch(() => undefined);
  }, []);
  const router = useRouter();
  const { accountId, signIn, busy } = useWallet();
  const [d, setD] = useState<Draft>(EMPTY);
  const [restored, setRestored] = useState(false);
  const [step, setStep] = useState<StepId>("start");
  // The AI key is never saved in the draft: it's chosen again after a reload.
  const [ai, setAi] = useState<AiChoice | null>(null);
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [handleStatus, setHandleStatus] = useState<{ available: boolean; reason: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const loaded = useRef(false);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  // A saved draft comes back, and the list of capabilities loads.
  useEffect(() => {
    const saved = readDraft();
    if (saved && (saved.name || saved.template)) {
      setD(saved);
      setRestored(true);
      setStep(saved.template ? "identity" : "start");
    }
    loaded.current = true;
    fetch("/api/capabilities")
      .then((r) => r.json())
      .then((all: CatalogEntry[]) => setCatalog(Array.isArray(all) ? all : []))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...d, icon: null }));
      } catch {}
    }
  }, [d]);

  const index = STEPS.findIndex((s) => s.id === step);

  function go(to: StepId) {
    setError(null);
    setStep(to);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function applyTemplate(id: string) {
    const t = TEMPLATES.find((x) => x.id === id)!;
    const choices = t.turnsOn.map((cid) => ({ id: cid, config: {}, on: true }));
    setD((x) => ({ ...x, template: id, persona: t.persona, strategy: t.strategy, choices, launchpad: t.launchpad }));
    go("identity");
  }

  function startOver() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {}
    setD(EMPTY);
    setAi(null);
    setRestored(false);
    setHandleStatus(null);
    go("start");
  }

  async function checkHandle(value: string) {
    if (!value) return setHandleStatus(null);
    const res = await fetch(`/api/handles/${encodeURIComponent(value)}`).catch(() => null);
    if (res?.ok) setHandleStatus(await res.json());
  }

  function onTicker(value: string) {
    if (!d.handleEdited && value) {
      const suggestion = `${value.toLowerCase().replace(/[^a-z0-9]/g, "")}${Math.floor(1000 + Math.random() * 9000)}`;
      set("handle", suggestion);
      void checkHandle(suggestion);
    }
  }

  async function onIcon(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("The logo must be an image (PNG, JPG, WebP or GIF).");
    try {
      set("icon", await compressIcon(file));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const abilities = useMemo(() => withChoices(catalog, d.choices), [catalog, d.choices]);
  const feeShare = incomeShare(abilities);

  /** What's missing for a step, or null when it's done. */
  const problem = (id: StepId): string | null => {
    switch (id) {
      case "start":
        return d.template ? null : "Pick a starting point.";
      case "identity":
        if (!d.name.trim()) return "Give the agent a name.";
        if (!/^[A-Za-z0-9]{2,10}$/.test(d.symbol)) return "The ticker is 2 to 10 letters or digits.";
        if (handleStatus && !handleStatus.available) return handleStatus.reason === "taken" ? "That public page is taken. Pick another." : (handleStatus.reason ?? "Pick another public page.");
        if (![d.website, d.twitter, d.telegram].every(isUrl)) return "Links must start with https://";
        return null;
      case "token":
        return taxed(d.launchpad) ? taxError(d.tax) : null;
      case "brain":
        return ai ? null : "Choose the agent's brain: Orvyn AI, or verify your own key.";
      case "behaviour":
        return null;
      case "capabilities":
        return feeShare > 100 ? "Capabilities can set aside at most 100% of income. Lower their income shares." : null;
      case "review":
        return STEPS.slice(0, -1).map((s) => problem(s.id)).find(Boolean) ?? null;
    }
  };

  function next() {
    const p = problem(step);
    if (p) return setError(p);
    if (index < STEPS.length - 1) go(STEPS[index + 1].id);
  }

  async function create() {
    const firstBad = STEPS.slice(0, -1).find((s) => problem(s.id));
    if (firstBad) {
      go(firstBad.id);
      setError(problem(firstBad.id));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      if (!accountId) await signIn();
      const res = await fetch("/api/agents", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: d.name.trim(),
          symbol: d.symbol.toUpperCase(),
          description: d.description.trim(),
          icon: d.icon,
          links: { website: d.website || null, twitter: d.twitter || null, telegram: d.telegram || null },
          persona: d.persona.trim(),
          strategy: d.strategy.trim(),
          autopilotIntervalMin: d.autopilotInterval,
          rateLimitPerMinute: d.rateLimit,
          billingMode: d.billingMode,
          handle: d.handle || undefined,
          capabilities: d.choices,
          minHoldingTokens: d.minHolding,
          chatMessagesPerHour: d.chatPerHour,
          tax: taxed(d.launchpad) ? d.tax : null,
          launchpad: d.launchpad,
          ai,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't create the agent.");
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {}
      router.push(`/agents/${data.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSubmitting(false);
    }
  }

  const template = TEMPLATES.find((t) => t.id === d.template);
  const nameOf = (id: string) => catalog.find((c) => c.id === id)?.name ?? id;
  const starts = (id: string) => catalog.find((c) => c.id === id)?.start;
  const turnedOff = abilities.filter((c) => !c.on && starts(c.id) !== "asks").map((c) => nameOf(c.id));
  const turnedOn = d.choices.filter((c) => c.on && (starts(c.id) ?? "asks") === "asks").map((c) => nameOf(c.id));
  const abilitySummary = `${turnedOff.length ? `Everything except ${turnedOff.join(", ")}` : "Everything"}. ${turnedOn.length ? `Works on its own: ${turnedOn.join(", ")}.` : "Nothing works on its own."} Copilot starts off.${feeShare > 0 ? ` ${feeShare}% of token income is set aside for budgets.` : ""}`;
  const launchCost = !taxed(d.launchpad) ? "Nothing" : d.launchpad === "flap" ? "About 0.02 BNB (gas and reserve)" : "About 0.03 BNB";
  const venue = d.launchpad === "flap" ? "Flap" : d.launchpad === "orvyn" ? "Orvyn" : "four.meme";
  const meta = STEPS[index];

  return (
    <>
      <section className="page-head">
        <div>
          <p className="eyebrow">Agents</p>
          <h1>New agent</h1>
          <p>An agent has its own wallet on BNB Chain, a public page, a brain and everything in the Orvyn agent stack. It takes about two minutes.</p>
        </div>
      </section>

      {restored && step !== "review" && (
        <div className="card cr-note">
          <p>
            <b>Picked up where you left off.</b> Your draft is saved in this browser as you go.
          </p>
          <button type="button" className="btn btn-ghost" onClick={startOver}>
            Start over
          </button>
        </div>
      )}

      <div className="cr cw" ref={topRef}>
        <div className="stack">
          <nav className="cw-steps" aria-label="Steps">
            <div className="cw-bar" aria-hidden="true">
              <i style={{ width: `${(index / (STEPS.length - 1)) * 100}%` }} />
            </div>
            <ol>
              {STEPS.map((s, i) => {
                const reachable = i <= index || STEPS.slice(0, i).every((x) => !problem(x.id));
                return (
                  <li key={s.id} className={`${s.id === step ? "on" : ""}${i < index && !problem(s.id) ? " done" : ""}`}>
                    <button type="button" disabled={!reachable} onClick={() => go(s.id)} aria-current={s.id === step ? "step" : undefined}>
                      <span className="cw-dot">{i < index && !problem(s.id) ? "✓" : i + 1}</span>
                      <span className="cw-label">{s.title}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <section className="card cr-section">
            <div className="cr-section-head">
              <span className="cr-num">{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h2>{meta.title}</h2>
                <p>{meta.hint}</p>
              </div>
            </div>

            {step === "start" && (
              <div className="cw-templates">
                {TEMPLATES.map((t) => (
                  <button key={t.id} type="button" className={`cw-template${d.template === t.id ? " on" : ""}`} onClick={() => applyTemplate(t.id)}>
                    <span className="cw-template-icon">
                      <TemplateIcon icon={t.icon} />
                    </span>
                    <b>{t.title}</b>
                    <span className="muted">{t.blurb}</span>
                    <ul>
                      {t.does.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                    </ul>
                  </button>
                ))}
              </div>
            )}

            {step === "identity" && (
              <div className="stack" style={{ gap: 4 }}>
                <div className="cw-identity">
                  <label
                    className={`cw-drop${dragging ? " over" : ""}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragging(false);
                      void onIcon(e.dataTransfer.files?.[0]);
                    }}
                  >
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => onIcon(e.target.files?.[0])} />
                    <Avatar icon={d.icon} symbol={d.symbol || "??"} />
                    <span>{d.icon ? "Change logo" : "Add a logo"}</span>
                    <span className="faint">Drop an image or click</span>
                  </label>
                  <div className="stack" style={{ gap: 0, flex: 1, minWidth: 0 }}>
                    <div className="row">
                      <div className="field">
                        <label htmlFor="name">Name</label>
                        <input id="name" maxLength={AGENT_NAME_MAX} value={d.name} placeholder="Atlas" onChange={(e) => set("name", e.target.value)} autoFocus />
                        <span className="faint">{d.name.length}/{AGENT_NAME_MAX}</span>
                      </div>
                      <div className="field">
                        <label htmlFor="symbol">Ticker</label>
                        <input
                          id="symbol"
                          maxLength={10}
                          value={d.symbol}
                          placeholder="ATLAS"
                          onChange={(e) => set("symbol", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                          onBlur={(e) => onTicker(e.target.value)}
                        />
                        <span className="faint">2 to 10 letters or digits</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="handle">Public page</label>
                  <div className="input-affix">
                    <input
                      id="handle"
                      value={d.handle}
                      placeholder="atlas1938"
                      maxLength={32}
                      onChange={(e) => {
                        const v = e.target.value.toLowerCase();
                        setD((x) => ({ ...x, handle: v, handleEdited: true }));
                        void checkHandle(v);
                      }}
                    />
                    <span>.{ROOT}</span>
                  </div>
                  <span className={handleStatus && !handleStatus.available ? "error" : "faint"}>
                    {handleStatus
                      ? handleStatus.available
                        ? "Available. Anyone can see the agent's profile, activity and read API here."
                        : handleStatus.reason === "taken"
                          ? "Taken. Pick another."
                          : handleStatus.reason
                      : "Leave it empty and one is made from the ticker."}
                  </span>
                </div>
                <div className="field">
                  <label htmlFor="description">Description</label>
                  <textarea
                    id="description"
                    maxLength={500}
                    value={d.description}
                    placeholder={template && template.id !== "blank" ? template.blurb : "What the agent does. Shown on its page, on the launchpad and in wallets."}
                    onChange={(e) => set("description", e.target.value)}
                  />
                </div>
                <details className="cw-more">
                  <summary>Links (optional)</summary>
                  <div className="row" style={{ marginTop: 12 }}>
                    <div className="field">
                      <label htmlFor="website">Website</label>
                      <input id="website" type="url" value={d.website} placeholder="https://" onChange={(e) => set("website", e.target.value)} />
                    </div>
                    <div className="field">
                      <label htmlFor="twitter">X</label>
                      <input id="twitter" type="url" value={d.twitter} placeholder="https://x.com/" onChange={(e) => set("twitter", e.target.value)} />
                    </div>
                    <div className="field">
                      <label htmlFor="telegram">Telegram</label>
                      <input id="telegram" type="url" value={d.telegram} placeholder="https://t.me/" onChange={(e) => set("telegram", e.target.value)} />
                    </div>
                  </div>
                </details>
              </div>
            )}

            {step === "token" && (
              <div className="stack" style={{ gap: 16 }}>
                <div className="cw-choice three" role="radiogroup" aria-label="Launchpad">
                  {(
                    [
                      ["fourmeme", "four.meme", "A tax token with a small launch fee. The best-known BNB launchpad.", "About 0.03 BNB"],
                      ["flap", "Flap", "The same tax on buys and sells for a year, at an address ending in 7777. No launch fee.", "About 0.02 BNB"],
                      ["orvyn", "Orvyn", launcherOn ? "Paired with ORVYN on PancakeSwap from a $3,000 market cap, liquidity locked for good. 80% of trading fees go to the agent. You launch it from your Agentic Wallet." : "Paired with ORVYN on PancakeSwap, 80% of trading fees to the agent. Opens once ORVYN is live.", "Free (gas)"],
                      ["none", "No token yet", "Earn from jobs, x402 and payments instead. Launch a token later from its page.", "Free"],
                    ] as const
                  ).map(([id, title, text, cost]) => (
                    <button key={id} type="button" role="radio" aria-checked={d.launchpad === id} className={`cw-option${d.launchpad === id ? " on" : ""}`} disabled={id === "orvyn" && !launcherOn} onClick={() => set("launchpad", id)}>
                      <span className="cw-option-head">
                        {id === "none" ? (
                          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                            <circle cx="12" cy="12" r="9" />
                            <path d="M8 12h8" />
                          </svg>
                        ) : (
                          <PlatformLogo id={id} size={20} />
                        )}
                        <b>{title}</b>
                      </span>
                      <span>{text}</span>
                      <em className="faint">{cost}</em>
                    </button>
                  ))}
                </div>
                {d.launchpad === "orvyn" && (
                  <p className="faint" style={{ margin: 0 }}>
                    Orvyn tokens have no tax. 1,000,000,000 supply, all in the pool; the agent earns 80% of the pool&apos;s trading fees. Orvyn&apos;s launcher needs a Binance Agent ID, so once the agent is live you launch it from its page with your Agentic Wallet.
                  </p>
                )}
                {taxed(d.launchpad) && (
                  <>
                    <p className="faint" style={{ margin: 0 }}>
                      The tax is written into the token at launch and can never change. The agent&apos;s share is its income.
                    </p>
                    <TaxFields value={d.tax} onChange={(t) => set("tax", t)} />
                  </>
                )}
              </div>
            )}

            {step === "brain" && <BrainStep value={ai} onChange={setAi} agentName={d.name} />}

            {step === "behaviour" && (
              <div className="stack" style={{ gap: 4 }}>
                {template && template.id !== "blank" && (
                  <p className="faint" style={{ marginTop: 0 }}>
                    Filled in from the {template.title} template. Make it yours.
                  </p>
                )}
                <div className="field">
                  <label htmlFor="persona">Persona</label>
                  <textarea id="persona" maxLength={2000} rows={3} value={d.persona} placeholder="How the agent talks to holders and clients." onChange={(e) => set("persona", e.target.value)} />
                  <span className="faint">{d.persona.length}/2000</span>
                </div>
                <div className="field">
                  <label htmlFor="strategy">Strategy</label>
                  <textarea
                    id="strategy"
                    maxLength={4000}
                    rows={5}
                    value={d.strategy}
                    placeholder="What it should do on its own when copilot is on: what to trade or accept, and the limits it must keep."
                    onChange={(e) => set("strategy", e.target.value)}
                  />
                  <span className="faint">Copilot starts off. You turn it on from the agent&apos;s page once you&apos;ve reviewed the limits.</span>
                </div>
                <div className="field">
                  <label htmlFor="billingMode">Hosting</label>
                  <div className="cw-choice" role="radiogroup" aria-label="Hosting">
                    {(
                      [
                        ["manual", "I pay monthly", "USDT, USDC, BNB or Binance Pay. From $20 a month, paid before it starts."],
                        ["autopay", "The agent pays itself", "Its hosting bill is paid from its own treasury."],
                      ] as const
                    ).map(([id, title, text]) => (
                      <button key={id} type="button" role="radio" aria-checked={d.billingMode === id} className={`cw-option${d.billingMode === id ? " on" : ""}`} onClick={() => set("billingMode", id)}>
                        <b>{title}</b>
                        <span>{text}</span>
                      </button>
                    ))}
                  </div>
                  <span className="faint">Each agent runs on its own server. If hosting lapses it pauses, and it resumes as soon as a payment lands.</span>
                </div>
                <details className="cw-more">
                  <summary>Limits (optional)</summary>
                  <div className="row" style={{ marginTop: 12 }}>
                    <div className="field">
                      <label htmlFor="minHolding">Tokens needed to chat</label>
                      <input id="minHolding" type="number" min={0} step="any" value={d.minHolding} onChange={(e) => set("minHolding", Number(e.target.value))} />
                    </div>
                    <div className="field">
                      <label htmlFor="chatPerHour">Chat messages per holder per hour</label>
                      <input id="chatPerHour" type="number" min={1} max={500} value={d.chatPerHour} onChange={(e) => set("chatPerHour", Number(e.target.value))} />
                    </div>
                    <div className="field">
                      <label htmlFor="autopilotInterval">Copilot runs every (minutes)</label>
                      <input id="autopilotInterval" type="number" min={1} max={180} value={d.autopilotInterval} onChange={(e) => set("autopilotInterval", Number(e.target.value))} />
                    </div>
                    <div className="field">
                      <label htmlFor="rateLimit">Agent service limit (requests a minute)</label>
                      <input id="rateLimit" type="number" min={1} max={600} value={d.rateLimit} onChange={(e) => set("rateLimit", Number(e.target.value))} />
                    </div>
                  </div>
                </details>
              </div>
            )}

            {step === "capabilities" && (
              <div className="stack" style={{ gap: 12 }}>
                <p className="faint" style={{ margin: 0 }}>
                  Your agent gets everything. You don&apos;t need to change anything here. Copilot starts off, so it won&apos;t trade, pay or post until you turn Copilot on from its page.
                  {template && turnedOn.length > 0 ? ` The ${template.title} template also turned on ${turnedOn.join(" and ")}, which ${turnedOn.length > 1 ? "work" : "works"} without Copilot. Check ${turnedOn.length > 1 ? "their" : "its"} settings below, or turn ${turnedOn.length > 1 ? "them" : "it"} off.` : ""}
                </p>
                {catalog.length === 0 && <p className="faint" style={{ margin: 0 }}>Loading the capabilities… You can still continue: your agent gets its default limits.</p>}
                <CapabilityPicker catalog={catalog} value={d.choices} onChange={(c) => set("choices", c)} />
              </div>
            )}

            {step === "review" && (
              <div className="stack" style={{ gap: 16 }}>
                <dl className="cw-review">
                  {(
                    [
                      ["identity", "Agent", `${d.name || "?"} · $${d.symbol || "?"}`],
                      ["identity", "Public page", d.handle ? `${d.handle}.${ROOT}` : "Made from the ticker"],
                      ["token", "Token", d.launchpad === "none" ? "No token yet" : d.launchpad === "orvyn" ? "Orvyn · no tax, 80% of trading fees to the agent" : `${venue} · ${d.tax.feeRate}% tax, ${(d.tax.feeRate * d.tax.recipientRate) / 100}% to the agent`],
                      ["brain", "Brain", ai ? `${ai.provider === "orvyn" ? "Orvyn AI" : ai.provider} · ${ai.model}` : "Not chosen"],
                      ["behaviour", "Hosting", d.billingMode === "autopay" ? "The agent pays itself" : "You pay monthly · from $20, paid before it starts"],
                      ["capabilities", "Capabilities", abilitySummary],
                    ] as const
                  ).map(([to, k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(to)}>
                        Edit
                      </button>
                    </div>
                  ))}
                </dl>
                <div className="cw-next">
                  <h3>What happens next</h3>
                  <ol>
                    <li>
                      <b>Its wallet is created</b> on BNB Chain. You own the agent.
                    </li>
                    <li>
                      <b>You fund it</b> with a little BNB. {taxed(d.launchpad) ? `${launchCost} to launch its token.` : "Enough for gas."}
                    </li>
                    {taxed(d.launchpad) && (
                      <li>
                        <b>Its token launches</b> on {venue}, and the tax starts paying the agent.
                      </li>
                    )}
                    {d.launchpad === "orvyn" && (
                      <li>
                        <b>You launch its token</b> on Orvyn from the agent&apos;s page, with your Agentic Wallet. Its trading fees pay the agent.
                      </li>
                    )}
                    <li>
                      <b>You turn on copilot</b> when you&apos;re ready. Until then it only chats.
                    </li>
                  </ol>
                </div>
                {!accountId && (
                  <p className="faint" style={{ margin: 0 }}>
                    Creating connects your wallet: the agent belongs to it.
                  </p>
                )}
              </div>
            )}

            {error && (
              <p className="error" role="alert" style={{ margin: "14px 0 0" }}>
                {error}
              </p>
            )}

            {!(step === "start" && !d.template) && (
            <div className="cw-nav">
              {index > 0 ? (
                <button type="button" className="btn" onClick={() => go(STEPS[index - 1].id)} disabled={submitting}>
                  Back
                </button>
              ) : (
                <span />
              )}
              {step === "review" ? (
                <button type="button" className="btn btn-primary btn-lg" onClick={create} disabled={submitting || busy}>
                  {submitting ? (accountId ? "Creating the wallet…" : "Connecting…") : accountId ? "Create agent" : "Connect wallet and create"}
                </button>
              ) : step === "start" ? (
                d.template && (
                  <button type="button" className="btn btn-primary" onClick={next}>
                    Continue
                  </button>
                )
              ) : (
                <button type="button" className="btn btn-primary" onClick={next}>
                  {step === "capabilities" ? "Review" : "Continue"}
                </button>
              )}
            </div>
            )}
          </section>
        </div>

        <aside className="cr-side">
          <div className="card cr-preview">
            <p className="eyebrow" style={{ marginBottom: 12 }}>
              Preview
            </p>
            <div className="agent-card" style={{ gap: 12 }}>
              <div className="agent-head">
                <Avatar icon={d.icon} symbol={d.symbol || "??"} />
                <div className="agent-title">
                  <b>{d.name || "Your agent"}</b>
                  <span>${d.symbol || "TICKER"}</span>
                </div>
                <span className="badge status awaiting_funds">Needs funding</span>
              </div>
              <p className="agent-desc">{d.description || template?.blurb || "What the agent does, shown on its page and in wallets."}</p>
              <div className="agent-tags">
                {template && template.id !== "blank" && <span className="chip">{template.title}</span>}
                {ai && <span className="chip">{ai.model.split("/").pop()}</span>}
                <span className="chip accent">{turnedOff.length ? "Custom capabilities" : "Every capability"}</span>
              </div>
            </div>
            <dl className="kv" style={{ marginTop: 16 }}>
              <div>
                <dt>Public page</dt>
                <dd className="mono">{d.handle ? `${d.handle}.${ROOT}` : "-"}</dd>
              </div>
              <div>
                <dt>To launch</dt>
                <dd>{launchCost}</dd>
              </div>
              <div>
                <dt>Brain</dt>
                <dd>{ai ? (ai.provider === "orvyn" ? "Orvyn AI" : ai.provider) : "-"}</dd>
              </div>
              <div>
                <dt>Hosting</dt>
                <dd>From $20 a month, no trial</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </>
  );
}
