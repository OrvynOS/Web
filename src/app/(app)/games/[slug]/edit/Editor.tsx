"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useWallet } from "@/lib/wallet";
import { SceneEditor } from "./SceneEditor";
import type { GameView } from "@/lib/api-types";

type Draft = Record<string, unknown> & { scenes?: Record<string, { rules?: Rule[] }>; prefabs?: Record<string, unknown>; vars?: Record<string, unknown> };
type Rule = { when: Record<string, unknown>; if?: Record<string, unknown>[]; do: Record<string, unknown>[] };
type View = GameView & { draft: Draft; problems: string[] };
type Asset = { name: string; mime: string; size: number };
type Tab = "scene" | "rules" | "file" | "files" | "publish" | "world";

// ---------- Dream worlds ----------

const WORLD_MODELS = [
  { id: "dream", name: "Orvyn Dream", what: "Orvyn's own generated landscapes, shaped by your prompt. Runs anywhere; can be free.", gpu: false, image: false },
  { id: "yume", name: "YUME 1.5", what: "Walk into your picture: the world model continues it as players move. Runs on a GPU.", gpu: true, image: true },
  { id: "worldplay", name: "HY-World 1.5 WorldPlay (Tencent)", what: "A world that stays consistent as players explore it. Runs on a GPU. Its licence doesn't cover the EU, the UK or South Korea, so players there can't open it.", gpu: true, image: true },
];

/** A world game's settings (`orvyn-world/1`). */
function WorldSettings({ world, uploads, onChange }: { world: Draft; uploads: string[]; onChange: (next: Draft) => void }) {
  const model = WORLD_MODELS.find((m) => m.id === world.model) ?? WORLD_MODELS[0];
  const images = uploads.filter((u) => /\.(png|jpe?g|webp)$/i.test(u));
  const set = (patch: Record<string, unknown>) => onChange({ ...world, ...patch } as Draft);
  return (
    <div className="stack" style={{ gap: 12 }}>
      <h2 style={{ margin: 0 }}>World</h2>
      <label className="stack" style={{ gap: 4 }}>
        <span>Model</span>
        <select className="input" value={model.id} onChange={(e) => set({ model: e.target.value })}>
          {WORLD_MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <p className="faint" style={{ margin: 0 }}>{model.what}</p>
      <label className="stack" style={{ gap: 4 }}>
        <span>The world</span>
        <textarea className="input" rows={4} defaultValue={String(world.prompt ?? "")} onBlur={(e) => set({ prompt: e.target.value.trim() })} placeholder="A golden dusk over endless dunes and still water" />
      </label>
      {model.image && (
        <label className="stack" style={{ gap: 4 }}>
          <span>Starting picture</span>
          <select className="input" value={String(world.image ?? "")} onChange={(e) => set({ image: e.target.value || undefined })}>
            <option value="">Choose an upload…</option>
            {images.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
          {!images.length && <span className="faint">Upload a picture under Images first.</span>}
        </label>
      )}
      <div style={{ display: "flex", gap: 8 }}>
        <label className="stack" style={{ gap: 4, flex: 1 }}>
          <span>One visit (minutes)</span>
          <select className="input" value={String(Math.round(Number(world.seconds ?? 300) / 60))} onChange={(e) => set({ seconds: Number(e.target.value) * 60 })}>
            {[1, 2, 3, 5, 8, 10].map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label className="stack" style={{ gap: 4, flex: 1 }}>
          <span>Picture size</span>
          <select className="input" value={JSON.stringify(world.size ?? [640, 360])} onChange={(e) => set({ size: JSON.parse(e.target.value) })}>
            <option value="[480,270]">480 × 270 (smoothest)</option>
            <option value="[640,360]">640 × 360</option>
            <option value="[960,540]">960 × 540</option>
            <option value="[1280,720]">1280 × 720 (sharpest)</option>
          </select>
        </label>
      </div>
      <p className="faint" style={{ margin: 0 }}>
        {model.gpu
          ? "GPU worlds cost Orvyn GPU time every minute, so they're paid or token-gated, and each player gets a daily allowance."
          : "Orvyn Dream runs without a GPU, so it can be free to play."}{" "}
        Players move with W A S D, look with the arrows, and rise with space.
      </p>
    </div>
  );
}

// ---------- Leaderboard and saves ----------

/** The game file's `leaderboard` and `save`: edited here, stored in the draft. */
function LeaderboardSettings({ draft, onChange }: { draft: Draft | null; onChange: (next: Draft) => void }) {
  if (!draft) return null;
  const vars = Object.keys(draft.vars ?? {});
  const lb = draft.leaderboard as { var: string; order?: string; label?: string } | undefined;
  const saved = Array.isArray(draft.save) ? (draft.save as string[]) : [];
  const set = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch } as Draft;
    for (const k of Object.keys(patch)) if (patch[k] === undefined) delete next[k];
    onChange(next);
  };
  const hasBrowserScripts = Object.keys((draft.scripts as Record<string, string>) ?? {}).some((k) => /\.(ts|js)$/.test(k));
  return (
    <div className="stack" style={{ gap: 8, borderTop: "1px solid var(--line)", paddingTop: 10 }}>
      <b>Leaderboard and saves</b>
      <label className="stack" style={{ gap: 4 }}>
        <span>Leaderboard</span>
        <select
          className="input"
          value={lb?.var ?? ""}
          onChange={(e) => set({ leaderboard: e.target.value ? { var: e.target.value, order: e.target.value === "$time" ? "low" : (lb?.order ?? "high"), label: lb?.label } : undefined })}
        >
          <option value="">None</option>
          {vars.map((v) => (
            <option key={v} value={v}>
              Best {v}
            </option>
          ))}
          <option value="$time">Fastest win (time)</option>
        </select>
      </label>
      {lb && (
        <div style={{ display: "flex", gap: 8 }}>
          <select className="input" value={lb.order ?? "high"} onChange={(e) => set({ leaderboard: { ...lb, order: e.target.value } })} aria-label="Order">
            <option value="high">Higher is better</option>
            <option value="low">Lower is better</option>
          </select>
          <input className="input" placeholder="Column name (Score, Best time)" defaultValue={lb.label ?? ""} onBlur={(e) => set({ leaderboard: { ...lb, label: e.target.value.trim() || undefined } })} />
        </div>
      )}
      {lb && hasBrowserScripts && <p className="error" style={{ margin: 0 }}>Leaderboards need the whole game to run in the engine (rules or Rhai): Orvyn replays every run to check the score. Remove the TypeScript/JavaScript scripts first.</p>}
      <span>Keep for each player between plays</span>
      {vars.length ? (
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          {vars.map((v) => (
            <label key={v} style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input
                type="checkbox"
                checked={saved.includes(v)}
                disabled={lb?.var === v}
                onChange={(e) => {
                  const next = e.target.checked ? [...saved, v] : saved.filter((x) => x !== v);
                  set({ save: next.length ? next : undefined });
                }}
              />
              {v}
            </label>
          ))}
        </div>
      ) : (
        <p className="faint" style={{ margin: 0 }}>Add variables to the game (vars) to keep them between plays.</p>
      )}
      <p className="faint" style={{ margin: 0 }}>Players sign in to Orvyn to keep progress and get on the board. Every score is checked by replaying the run in the engine.</p>
    </div>
  );
}

// ---------- Rules in words ----------

function describeWhen(w: Record<string, unknown>) {
  switch (w.event) {
    case "start":
      return "When the scene starts";
    case "tick":
      return "Every frame";
    case "every":
      return `Every ${w.seconds}s`;
    case "key":
      return `When ${w.key} is ${w.state ?? "pressed"}`;
    case "tap":
      return w.tag ? `When a ${w.tag} is tapped` : "When the screen is tapped";
    case "collide":
      return `When a ${w.a} touches a ${w.b}`;
    case "var":
      return `When ${w.name} ${w.op} ${JSON.stringify(w.value)}`;
    default:
      return `When ${String(w.event)}`;
  }
}

function describeAction(a: Record<string, unknown>) {
  switch (a.action) {
    case "add":
      return `add ${a.value} to ${a.var}`;
    case "set":
      return `set ${a.var} to ${JSON.stringify(a.value)}`;
    case "spawn":
      return `spawn a ${a.prefab}${a.at ? ` at ${a.at}` : ""}`;
    case "destroy":
      return `remove ${a.target ?? "self"}`;
    case "sound":
      return `play ${a.sound}`;
    case "win":
      return `win${a.message ? ` (“${a.message}”)` : ""}`;
    case "lose":
      return `lose${a.message ? ` (“${a.message}”)` : ""}`;
    case "scene":
      return `go to ${a.scene}`;
    case "call":
      return `run script ${a.function}`;
    default:
      return String(a.action);
  }
}

const describe = (r: Rule) => `${describeWhen(r.when)}${r.if?.length ? `, if ${r.if.map((c) => ("var" in c ? `${c.var} ${c.op} ${c.value}` : "count" in c ? `count of ${c.count} ${c.op} ${c.value}` : `${Number(c.chance) * 100}% chance`)).join(" and ")}` : ""}: ${r.do.map(describeAction).join(", then ")}.`;

const num = (s: string) => (s.trim() === "" || Number.isNaN(Number(s)) ? s : Number(s));

function RuleBuilder({ draft, onAdd }: { draft: Draft; onAdd: (scene: string, rule: Rule) => void }) {
  const scenes = Object.keys(draft.scenes ?? {});
  const prefabs = Object.keys(draft.prefabs ?? {});
  const [f, setF] = useState({ scene: scenes[0] ?? "", event: "collide", a: "player", b: prefabs[0] ?? "", key: "space", state: "pressed", seconds: "1", tag: "", vname: Object.keys(draft.vars ?? {})[0] ?? "score", vop: ">=", vvalue: "10", cond: false, cvar: "score", cop: ">=", cvalue: "1", action: "add", var: Object.keys(draft.vars ?? {})[0] ?? "score", value: "1", prefab: prefabs[0] ?? "", target: "b", message: "", sceneTo: scenes[0] ?? "", fn: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });
  const when: Record<string, unknown> =
    f.event === "collide" ? { event: "collide", a: f.a, b: f.b } : f.event === "key" ? { event: "key", key: f.key, state: f.state } : f.event === "every" ? { event: "every", seconds: Number(f.seconds) } : f.event === "tap" ? { event: "tap", ...(f.tag ? { tag: f.tag } : {}) } : f.event === "var" ? { event: "var", name: f.vname, op: f.vop, value: num(f.vvalue) } : { event: f.event };
  const action: Record<string, unknown> =
    f.action === "add" ? { action: "add", var: f.var, value: Number(f.value) } : f.action === "set" ? { action: "set", var: f.var, value: num(f.value) } : f.action === "spawn" ? { action: "spawn", prefab: f.prefab, at: f.target } : f.action === "destroy" ? { action: "destroy", target: f.target } : f.action === "win" || f.action === "lose" ? { action: f.action, ...(f.message ? { message: f.message } : {}) } : f.action === "scene" ? { action: "scene", scene: f.sceneTo } : f.action === "call" ? { action: "call", function: f.fn } : { action: f.action };
  const rule: Rule = { when, ...(f.cond ? { if: [{ var: f.cvar, op: f.cop, value: num(f.cvalue) }] } : {}), do: [action] };
  const field = { className: "input", style: { width: "auto", minWidth: 90 } };
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <b>When</b>
        <select {...field} value={f.event} onChange={set("event")} aria-label="Event">
          <option value="collide">two things touch</option>
          <option value="key">a key</option>
          <option value="tap">a tap</option>
          <option value="every">a timer</option>
          <option value="var">a variable reaches</option>
          <option value="start">the scene starts</option>
        </select>
        {f.event === "collide" && (
          <>
            <input {...field} value={f.a} onChange={set("a")} aria-label="First tag" placeholder="tag" /> touches <input {...field} value={f.b} onChange={set("b")} aria-label="Second tag" placeholder="tag" />
          </>
        )}
        {f.event === "key" && (
          <>
            <input {...field} value={f.key} onChange={set("key")} aria-label="Key" />
            <select {...field} value={f.state} onChange={set("state")} aria-label="Key state">
              <option value="pressed">pressed</option>
              <option value="down">held</option>
              <option value="released">released</option>
            </select>
          </>
        )}
        {f.event === "tap" && <input {...field} value={f.tag} onChange={set("tag")} placeholder="tag (or anywhere)" aria-label="Tag" />}
        {f.event === "every" && (
          <>
            <input {...field} value={f.seconds} onChange={set("seconds")} aria-label="Seconds" /> seconds
          </>
        )}
        {f.event === "var" && (
          <>
            <input {...field} value={f.vname} onChange={set("vname")} aria-label="Variable" />
            <select {...field} value={f.vop} onChange={set("vop")} aria-label="Comparison">
              {[">=", ">", "==", "<", "<=", "!="].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
            <input {...field} value={f.vvalue} onChange={set("vvalue")} aria-label="Value" />
          </>
        )}
      </div>
      <label style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
        <input type="checkbox" checked={f.cond} onChange={set("cond")} /> only if
        {f.cond && (
          <>
            <input {...field} value={f.cvar} onChange={set("cvar")} aria-label="Condition variable" />
            <select {...field} value={f.cop} onChange={set("cop")} aria-label="Condition comparison">
              {[">=", ">", "==", "<", "<=", "!="].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
            <input {...field} value={f.cvalue} onChange={set("cvalue")} aria-label="Condition value" />
          </>
        )}
      </label>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <b>Do</b>
        <select {...field} value={f.action} onChange={set("action")} aria-label="Action">
          <option value="add">add to a variable</option>
          <option value="set">set a variable</option>
          <option value="spawn">spawn</option>
          <option value="destroy">remove</option>
          <option value="win">win</option>
          <option value="lose">lose</option>
          <option value="scene">go to scene</option>
          <option value="restart">restart</option>
          <option value="call">run a script function</option>
        </select>
        {(f.action === "add" || f.action === "set") && (
          <>
            <input {...field} value={f.var} onChange={set("var")} aria-label="Variable" /> {f.action === "add" ? "by" : "to"} <input {...field} value={f.value} onChange={set("value")} aria-label="Value" />
          </>
        )}
        {f.action === "spawn" && (
          <>
            <select {...field} value={f.prefab} onChange={set("prefab")} aria-label="Prefab">
              {prefabs.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>{" "}
            at <input {...field} value={f.target} onChange={set("target")} aria-label="Where" />
          </>
        )}
        {f.action === "destroy" && <input {...field} value={f.target} onChange={set("target")} aria-label="Target" placeholder="self, b, tag:enemy" />}
        {(f.action === "win" || f.action === "lose") && <input {...field} value={f.message} onChange={set("message")} placeholder="message" aria-label="Message" />}
        {f.action === "scene" && (
          <select {...field} value={f.sceneTo} onChange={set("sceneTo")} aria-label="Scene">
            {scenes.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
        {f.action === "call" && <input {...field} value={f.fn} onChange={set("fn")} placeholder="function name" aria-label="Function" />}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {scenes.length > 1 && (
          <select {...field} value={f.scene} onChange={set("scene")} aria-label="In scene">
            {scenes.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
        <span className="faint">{describe(rule)}</span>
        <button className="btn" onClick={() => onAdd(f.scene || scenes[0], rule)} disabled={!scenes.length}>
          Add rule
        </button>
      </div>
    </div>
  );
}

// ---------- The editor ----------

export function Editor({ slug }: { slug: string }) {
  const { accountId, signIn, busy } = useWallet();
  const [game, setGame] = useState<View | null>(null);
  const [text, setText] = useState("");
  const [tabState, setTab] = useState<Tab>("scene");
  const [problems, setProblems] = useState<string[]>([]);
  const [playtest, setPlaytest] = useState<{ findings: string[]; runs: { bot: string; status: string; seconds: number }[] } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [assets, setAssets] = useState<{ assets: Asset[]; referenced: string[] } | null>(null);
  const [access, setAccess] = useState<GameView["access"]>({ kind: "free", tips: true });

  const draft = useMemo<Draft | null>(() => {
    try {
      return JSON.parse(text) as Draft;
    } catch {
      return null;
    }
  }, [text]);

  const refreshPreview = useCallback(async (id: string) => {
    const r = await fetch(`/api/games/${id}/access?draft=1`);
    const b = await r.json().catch(() => null);
    if (r.ok && b?.playUrl) setPreview(`${b.playUrl}&r=${Date.now()}`);
  }, []);

  const loadAssets = useCallback(async (id: string) => {
    const r = await fetch(`/api/games/${id}/assets`);
    if (r.ok) setAssets(await r.json());
  }, []);

  useEffect(() => {
    if (!accountId) return;
    (async () => {
      const r = await fetch(`/api/games/${encodeURIComponent(slug)}`);
      const b = await r.json().catch(() => null);
      if (!r.ok || !b?.game?.draft) return setError(b?.error ?? "You can only edit your own games.");
      setGame(b.game);
      setText(JSON.stringify(b.game.draft, null, 2));
      setProblems(b.game.problems ?? []);
      setAccess(b.game.access);
      void refreshPreview(b.game.id);
      void loadAssets(b.game.id);
    })();
  }, [accountId, slug, refreshPreview, loadAssets]);

  async function patch(body: Record<string, unknown>, label: string) {
    if (!game) return;
    setError(null);
    setStatus(`${label}…`);
    const r = await fetch(`/api/games/${game.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const b = await r.json().catch(() => ({}));
    setStatus(null);
    if (!r.ok) return setError(b.error ?? "Couldn't save.");
    setGame(b.game);
    if (b.check) {
      setProblems([...b.check.problems, ...b.check.missingAssets.map((m: string) => `${m} hasn't been uploaded`)]);
      setPlaytest(b.check.playtest ?? null);
    }
    return b;
  }

  async function save(next?: Draft) {
    const d = next ?? draft;
    if (!d) return setError("The file isn't valid JSON.");
    if (next) setText(JSON.stringify(next, null, 2));
    if (await patch({ draft: d }, "Saving and checking")) void refreshPreview(game!.id);
  }

  async function publish() {
    if (!game) return;
    if (draft && JSON.stringify(draft) !== JSON.stringify(game.draft)) await save();
    setStatus("Publishing…");
    setError(null);
    const r = await fetch(`/api/games/${game.id}/publish`, { method: "POST" });
    const b = await r.json().catch(() => ({}));
    setStatus(null);
    if (!r.ok) return setError(b.error ?? "Couldn't publish.");
    setGame({ ...game, ...b.game });
    setStatus(`Published version ${b.game.version}.`);
  }

  async function upload(files: FileList | null) {
    if (!game || !files) return;
    setError(null);
    for (const f of Array.from(files)) {
      setStatus(`Uploading ${f.name}…`);
      const r = await fetch(`/api/games/${game.id}/assets/${encodeURIComponent(f.name)}`, { method: "PUT", body: f });
      if (!r.ok) setError((await r.json().catch(() => ({}))).error ?? `Couldn't upload ${f.name}.`);
    }
    setStatus(null);
    await loadAssets(game.id);
    await save();
  }

  if (!accountId)
    return (
      <div className="empty">
        <b>Sign in to edit your game</b>
        <button className="btn btn-primary" onClick={() => signIn().catch(() => undefined)} disabled={busy}>
          Connect wallet
        </button>
      </div>
    );
  if (!game) return error ? <div className="empty"><b>Couldn&apos;t open this game</b><span>{error}</span></div> : <p className="faint">Loading…</p>;

  const size = (draft?.size as [number, number] | undefined) ?? game.size;
  const rules = Object.entries(draft?.scenes ?? {}).flatMap(([scene, s]) => (s.rules ?? []).map((r, i) => ({ scene, i, r })));
  const isWorld = draft?.format === "orvyn-world/1";
  const tabs: [Tab, string][] = isWorld
    ? [
        ["world", "World"],
        ["file", "World file"],
        ["files", "Images"],
        ["publish", "Publish"],
      ]
    : [
        ["scene", "Scene"],
        ["rules", "Rules"],
        ["file", "Game file"],
        ["files", "Images & sounds"],
        ["publish", "Publish"],
      ];
  // A world has no scene or rules: its first tab is the world.
  const tab = isWorld && (tabState === "scene" || tabState === "rules") ? "world" : !isWorld && tabState === "world" ? "scene" : tabState;

  return (
    <>
      <p className="faint" style={{ margin: "0 0 10px" }}>
        <Link className="link" href="/games/mine">
          My games
        </Link>{" "}
        / {game.title} {game.version > 0 && (<>· <Link className="link" href={`/games/${game.slug}`}>view page</Link></>)}
      </p>
      <div className="split">
        <div className="stack">
          <section className="card" style={{ padding: 0, overflow: "hidden" }}>
            <div style={{ position: "relative", aspectRatio: `${size[0]} / ${size[1]}`, background: "#000" }}>
              {preview && <iframe title="Preview" src={preview} sandbox="allow-scripts allow-pointer-lock" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }} />}
            </div>
          </section>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="btn btn-primary" onClick={() => save()} disabled={!!status || !draft}>
              Save &amp; check
            </button>
            <button className="btn" onClick={() => refreshPreview(game.id)}>
              Restart preview
            </button>
            {status && <span className="faint">{status}</span>}
          </div>
          {error && <p className="error" style={{ whiteSpace: "pre-wrap" }}>{error}</p>}
          <section className="card">
            <div className="card-head">
              <h2>Checks</h2>
              <span className={`badge ${problems.length ? "warn" : "live"}`}>{problems.length ? `${problems.length} to fix` : "Ready to publish"}</span>
            </div>
            {problems.length ? (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {problems.map((p) => (
                  <li key={p} className="faint" style={{ whiteSpace: "pre-wrap" }}>
                    {p}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="faint" style={{ margin: 0 }}>{isWorld ? "The world's settings are complete." : "The engine checked the file and played 10 seconds of it without problems."}</p>
            )}
          </section>
          {playtest && (
            <section className="card stack" style={{ gap: 8 }}>
              <div className="card-head">
                <h2>Playtest</h2>
                <span className="faint">
                  {playtest.runs.map((r) => `${r.bot}: ${r.status === "running" ? `${r.seconds}s, still going` : `${r.status} at ${r.seconds}s`}`).join(" · ")}
                </span>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {playtest.findings.map((f) => (
                  <li key={f} className="faint">
                    {f}
                  </li>
                ))}
              </ul>
              <p className="faint" style={{ margin: 0 }}>Three bots played 30 seconds each: one pressing nothing, one heading for what the rules reward, one pressing keys at random. Advice, not a reason you can&apos;t publish.</p>
            </section>
          )}
        </div>

        <div className="stack">
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {tabs.map(([id, label]) => (
              <button key={id} className={`btn ${tab === id ? "btn-primary" : ""}`} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </div>

          {tab === "world" && draft && (
            <section className="card">
              <WorldSettings world={draft} uploads={assets?.assets.map((x) => x.name) ?? []} onChange={(next) => void save(next)} />
            </section>
          )}

          {tab === "scene" && (
            <section className="card">
              {draft ? <SceneEditor game={draft} onChange={(next) => setText(JSON.stringify(next, null, 2))} uploads={assets?.assets.map((x) => x.name) ?? []} assetUrl={(file) => `/api/games/${game.id}/assets/${encodeURIComponent(file)}`} /> : <p className="error">The game file has a JSON error; fix it under Game file.</p>}
            </section>
          )}

          {tab === "rules" && (
            <section className="card stack" style={{ gap: 12 }}>
              <h2 style={{ margin: 0 }}>Rules</h2>
              {!draft ? (
                <p className="error">The game file has a JSON error; fix it under Game file.</p>
              ) : (
                <>
                  {rules.length === 0 && <p className="faint">No rules yet.</p>}
                  {rules.map(({ scene, i, r }) => (
                    <div key={`${scene}-${i}`} style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                      <span style={{ flex: 1 }}>{describe(r)}</span>
                      <button
                        className="btn"
                        aria-label="Remove rule"
                        onClick={() => {
                          const next = structuredClone(draft);
                          next.scenes![scene].rules!.splice(i, 1);
                          void save(next);
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <hr style={{ border: 0, borderTop: "1px solid var(--line)", width: "100%" }} />
                  <RuleBuilder
                    draft={draft}
                    onAdd={(scene, rule) => {
                      const next = structuredClone(draft);
                      next.scenes![scene].rules = [...(next.scenes![scene].rules ?? []), rule];
                      void save(next);
                    }}
                  />
                </>
              )}
            </section>
          )}

          {tab === "file" && (
            <section className="card stack" style={{ gap: 8 }}>
              <div className="card-head">
                <h2>Game file</h2>
                <span className="faint">{draft ? "orvyn-game/1" : "JSON error"}</span>
              </div>
              <textarea className="input" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} style={{ minHeight: 420, fontFamily: "var(--font-mono), monospace", fontSize: 12, whiteSpace: "pre" }} aria-label="Game file" />
              <p className="faint" style={{ margin: 0 }}>
                Scenes, entities, prefabs, tilemaps, behaviours, rules and scripts (Rhai or TypeScript). See the Orvyn Engine docs for every field.
              </p>
            </section>
          )}

          {tab === "files" && (
            <section className="card stack" style={{ gap: 8 }}>
              <h2 style={{ margin: 0 }}>Images &amp; sounds</h2>
              <p className="faint" style={{ margin: 0 }}>PNG, JPG, WebP, GIF, MP3, WAV, OGG or M4A, up to 5 MB each and 25 MB in all. Refer to them by name in the game file.</p>
              <input type="file" multiple accept=".png,.jpg,.jpeg,.webp,.gif,.mp3,.wav,.ogg,.m4a" onChange={(e) => upload(e.target.files)} />
              {assets?.assets.map((a) => (
                <div key={a.name} style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                  <span style={{ flex: 1 }}>{a.name}</span>
                  <span className="faint">{Math.max(1, Math.round(a.size / 1024))} KB</span>
                  <button
                    className="btn"
                    onClick={async () => {
                      await fetch(`/api/games/${game.id}/assets/${encodeURIComponent(a.name)}`, { method: "DELETE" });
                      await loadAssets(game.id);
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
              {assets && assets.referenced.filter((r) => !assets.assets.some((a) => a.name === r)).map((r) => <p key={r} className="error" style={{ margin: 0 }}>{r} is used but not uploaded</p>)}
            </section>
          )}

          {tab === "publish" && (
            <section className="card stack" style={{ gap: 10 }}>
              <h2 style={{ margin: 0 }}>Publish</h2>
              <label className="stack" style={{ gap: 4 }}>
                <span>Who can play</span>
                <select className="input" value={access.kind} onChange={(e) => setAccess({ ...access, kind: e.target.value as typeof access.kind })}>
                  <option value="free">Anyone, free</option>
                  <option value="paid">Players who buy it (USDT/USDC)</option>
                  <option value="token">Holders of an agent&apos;s token</option>
                </select>
              </label>
              {access.kind === "paid" && (
                <label className="stack" style={{ gap: 4 }}>
                  <span>Price (USD)</span>
                  <input className="input" inputMode="decimal" value={access.priceUsd ?? ""} onChange={(e) => setAccess({ ...access, priceUsd: Number(e.target.value) })} />
                </label>
              )}
              {access.kind === "token" && (
                <>
                  <label className="stack" style={{ gap: 4 }}>
                    <span>Agent id (its token unlocks the game)</span>
                    <input className="input" value={access.tokenAgentId ?? game.agent?.id ?? ""} onChange={(e) => setAccess({ ...access, tokenAgentId: e.target.value })} />
                  </label>
                  <label className="stack" style={{ gap: 4 }}>
                    <span>Tokens to hold</span>
                    <input className="input" inputMode="decimal" value={access.minTokens ?? ""} onChange={(e) => setAccess({ ...access, minTokens: Number(e.target.value) })} />
                  </label>
                </>
              )}
              <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <input type="checkbox" checked={access.tips} onChange={(e) => setAccess({ ...access, tips: e.target.checked })} /> Accept tips
              </label>
              {game.agent && (
                <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <input type="checkbox" checked={game.publishAsAgent} onChange={(e) => patch({ publishAsAgent: e.target.checked }, "Saving")} /> Publish as {game.agent.name} (payments go to its wallet)
                </label>
              )}
              {!isWorld && <LeaderboardSettings draft={draft} onChange={(next) => void save(next)} />}
              <p className="faint" style={{ margin: 0 }}>
                Payments go straight to {game.publishAsAgent && game.agent ? `${game.agent.name}'s` : "your"} wallet{game.payTo ? ` (${game.payTo.slice(0, 6)}…${game.payTo.slice(-4)})` : ""}, on BNB Chain.
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button className="btn" onClick={() => patch({ access }, "Saving")} disabled={!!status}>
                  Save settings
                </button>
                <button className="btn btn-primary" onClick={publish} disabled={!!status || problems.length > 0}>
                  {game.version ? `Publish version ${game.version + 1}` : "Publish"}
                </button>
                {game.version > 0 && (
                  <button className="btn" onClick={() => patch({ listed: game.status !== "published" }, game.status === "published" ? "Unlisting" : "Listing")}>
                    {game.status === "published" ? "Unlist" : "List in Games"}
                  </button>
                )}
              </div>
              {problems.length > 0 && <p className="faint" style={{ margin: 0 }}>Fix the checks first.</p>}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
