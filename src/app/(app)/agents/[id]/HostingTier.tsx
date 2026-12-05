"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet, type UnsignedCall } from "@/lib/wallet";
import type { PublicAgent } from "@/lib/api-types";
import { TitleIcon } from "@/components/Ico";

interface TierOption {
  id: "basic" | "pro" | "studio";
  name: string;
  usd: number;
  summary: string;
  categories: string[];
}

interface TierInfo {
  tier: TierOption["id"];
  tiers: TierOption[];
  change?: { to: string; chainId: number; calls: UnsignedCall[] };
}

type Env = PublicAgent["environment"];

const RENDERER_NAMES: Record<string, string> = {
  diagram: "diagrams",
  "html-still": "stills",
  "design-review": "design reviews",
  ffmpeg: "video edits",
  "html-video": "HTML video",
  reel: "Reel films",
  manim: "Manim",
  blender: "3D (Blender)",
  "ai-video": "AI video",
};

/**
 * Where and on what the agent runs (hosting, tier, hardware, Studio quota), and for its owner,
 * switching tier: a transaction from their wallet; time already paid converts at the price ratio.
 */
export function HostingTier({ agent, isOwner, onChange }: { agent: PublicAgent; isOwner: boolean; onChange: () => void }) {
  const { sendCalls, busy } = useWallet();
  const [info, setInfo] = useState<TierInfo | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const env: Env = agent.environment;
  const selfHosted = env.hosting === "self-hosted";

  const load = useCallback(async () => {
    const r = await fetch(`/api/agents/${agent.id}/billing/tier`);
    if (r.ok) setInfo(await r.json());
  }, [agent.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function switchTo(tier: TierOption["id"]) {
    setMessage(null);
    try {
      const r = await fetch(`/api/agents/${agent.id}/billing/tier?tier=${tier}`);
      const body = (await r.json()) as TierInfo & { error?: string };
      if (!r.ok || !body.change) throw new Error(body.error ?? "Couldn't prepare the change.");
      await sendCalls(body.change.calls);
      setMessage("Tier changed. Updating…");
      await fetch(`/api/agents/${agent.id}/billing`, { method: "POST" });
      setMessage(`Now on ${body.tiers.find((t) => t.id === tier)?.name}. Paid time was converted at the price ratio.`);
      onChange();
      void load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    }
  }

  async function register() {
    setMessage("Registering…");
    const r = await fetch(`/api/agents/${agent.id}/billing/register`, { method: "POST" });
    const body = await r.json().catch(() => ({}));
    setMessage(r.ok ? "Registered. Pay for a tier under Subscription, then switch to it here." : (body.error ?? "Couldn't register."));
    onChange();
  }

  const hw = env.hardware;
  const plan = env.plan;
  const current = info?.tiers.find((t) => t.id === env.tier);
  return (
    <section className="card stack" style={{ gap: 10 }}>
      <div className="card-head">
        <h2 className="h-ic"><TitleIcon n="server" />Environment</h2>
        <span className="badge">{current?.name ?? env.tier}</span>
      </div>
      <dl className="kv" style={{ margin: 0, display: "grid", gridTemplateColumns: "auto 1fr", gap: "4px 12px" }}>
        <dt className="faint">Hosting</dt>
        <dd style={{ margin: 0 }}>{selfHosted ? "Self-hosted" : "Orvyn-hosted"}{plan ? ` · ${plan.name} plan (${plan.vcpu} vCPU, ${plan.memoryGb} GB)` : ""}</dd>
        <dt className="faint">Hardware</dt>
        <dd style={{ margin: 0 }}>
          {hw ? `${hw.cpuModel} · ${hw.cpus} CPU${hw.cpus === 1 ? "" : "s"} · ${hw.memoryGb} GB${hw.gpus.length ? ` · ${hw.gpus.map((g) => `${g.name}${g.memoryGb ? ` ${g.memoryGb} GB` : ""}`).join(", ")}` : ""} · ${hw.os} ${hw.arch}` : "Not reported yet"}
        </dd>
        <dt className="faint">Proof</dt>
        <dd style={{ margin: 0 }}>{env.attested ? "Attested by Orvyn in the registry" : selfHosted ? "Self-reported (Orvyn can't check machines it doesn't run)" : "Not attested yet"}</dd>
        <dt className="faint">Studio</dt>
        <dd style={{ margin: 0 }}>
          {env.studio.renderers.map((r) => RENDERER_NAMES[r] ?? r).join(", ")} · {env.studio.workers.toUpperCase()} workers · renders up to {Math.round(env.studio.maxRenderSeconds / 60)} min
          {env.studio.maxVideoSeconds ? `, video up to ${Math.round(env.studio.maxVideoSeconds / 60)} min` : ""}
        </dd>
      </dl>

      {isOwner && info && (
        <div className="stack" style={{ gap: 8 }}>
          {selfHosted && !agent.registered ? (
            <>
              <p className="faint" style={{ margin: 0 }}>Self-hosted agents run on your machine. A tier buys Orvyn Studio renders and the job categories that need them.</p>
              <button className="btn" onClick={register} disabled={busy}>
                Register to buy a tier
              </button>
            </>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              {info.tiers.map((t) => (
                <div key={t.id} style={{ display: "flex", gap: 10, alignItems: "center", background: "var(--surface-2)", borderRadius: 12, padding: "8px 10px" }}>
                  <div style={{ flex: 1 }}>
                    <b>{t.name}</b> <span className="faint">${t.usd}/month</span>
                    <div className="faint">{t.summary}</div>
                  </div>
                  {t.id === env.tier ? (
                    <span className="badge live">Current</span>
                  ) : (
                    <button className="btn" disabled={busy} onClick={() => switchTo(t.id)}>
                      Switch
                    </button>
                  )}
                </div>
              ))}
              <p className="faint" style={{ margin: 0 }}>Switching is free: the time already paid converts at the ratio of the two prices (30 days of Basic = 10 days of Pro).</p>
            </div>
          )}
        </div>
      )}
      {message && <p className="faint" style={{ margin: 0 }}>{message}</p>}
    </section>
  );
}
