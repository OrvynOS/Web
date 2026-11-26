"use client";

/**
 * The visual scene editor: the scene drawn to scale. Drag entities to move them (snapped to a
 * grid), click one to edit it, add from prefabs or ready-made pieces, and paint the tile grid.
 * Every change edits the game file; "Save & check" saves and checks it.
 */
import { useEffect, useMemo, useRef, useState } from "react";

type Json = Record<string, unknown>;
type Entity = Json & { id?: string; prefab?: string; tags?: string[]; pos?: [number, number]; size?: [number, number]; color?: string; shape?: string; body?: string; sensor?: boolean; hud?: boolean; text?: { value: string; size?: number; color?: string; align?: string }; behaviours?: Json[]; sprite?: { image: string; frame?: number; anim?: string } };

const IMAGE_FILE = /\.(png|jpe?g|webp|gif)$/i;

/** Natural sizes of images, loaded once, for drawing sprite-sheet frames. */
function useImageSizes(urls: string[]) {
  const [sizes, setSizes] = useState<Record<string, [number, number]>>({});
  const key = urls.join("|");
  useEffect(() => {
    for (const u of key.split("|").filter(Boolean)) {
      const img = new Image();
      img.onload = () => setSizes((prev) => (prev[u] ? prev : { ...prev, [u]: [img.naturalWidth, img.naturalHeight] }));
      img.src = u;
    }
  }, [key]);
  return sizes;
}
type Tilemap = { tile: [number, number]; origin?: [number, number]; rows: string[]; legend: Record<string, string | { color?: string; image?: string; solid?: boolean }> };
type Scene = { entities?: Entity[]; tilemap?: Tilemap; bounds?: [number, number, number, number]; gravity?: [number, number]; background?: string; rules?: unknown[] };
type ImageAsset = { src: string; frame?: [number, number]; anims?: Record<string, unknown> };
type Game = Json & { size?: [number, number]; background?: string; prefabs?: Record<string, Entity>; scenes?: Record<string, Scene>; assets?: { images?: Record<string, ImageAsset>; sounds?: Record<string, string> } };

const GRID = 8;
const snap = (v: number) => Math.round(v / GRID) * GRID;

/** Ready-made pieces, no prefab needed. */
const PIECES: { label: string; make: () => Entity }[] = [
  { label: "Player (platformer)", make: () => ({ tags: ["player"], size: [14, 20], color: "#f1faee", body: "dynamic", behaviours: [{ type: "platformer", speed: 150, jump: 380 }] }) },
  { label: "Player (top-down)", make: () => ({ tags: ["player"], size: [14, 14], shape: "circle", color: "#a7e8ff", behaviours: [{ type: "topdown", speed: 140 }] }) },
  { label: "Wall / ground", make: () => ({ tags: ["wall"], size: [96, 16], color: "#3a3f58", body: "static" }) },
  { label: "Pickup", make: () => ({ tags: ["pickup"], size: [10, 10], shape: "circle", color: "#ffd166", sensor: true }) },
  { label: "Enemy (patrol)", make: () => ({ tags: ["enemy"], size: [16, 12], color: "#ef476f", body: "dynamic", behaviours: [{ type: "patrol", speed: 50, range: 48 }] }) },
  { label: "Text / score", make: () => ({ hud: true, size: [160, 16], text: { value: "Score {score}", size: 13, align: "left", color: "#ffffff" } }) },
];

const BEHAVIOURS: Record<string, Json> = {
  platformer: { type: "platformer", speed: 150, jump: 380 },
  topdown: { type: "topdown", speed: 140 },
  patrol: { type: "patrol", speed: 50, range: 48 },
  follow: { type: "follow", target: "player", speed: 50 },
  bounce: { type: "bounce" },
  wrap: { type: "wrap" },
  spin: { type: "spin", speed: 90 },
  lifetime: { type: "lifetime", seconds: 3 },
  offscreen: { type: "offscreen" },
  pointer: { type: "pointer" },
};

/** An entity with its prefab's fields filled in (for drawing). */
function resolved(e: Entity, prefabs: Record<string, Entity>): Entity {
  const base = e.prefab ? (prefabs[e.prefab] ?? {}) : {};
  return { ...base, ...Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined)) } as Entity;
}

export function SceneEditor({ game: input, onChange, uploads = [], assetUrl }: { game: Json; onChange: (next: Json) => void; uploads?: string[]; assetUrl?: (file: string) => string }) {
  const game = input as Game;
  const images = game.assets?.images ?? {};
  const imageUrl = (name: string) => {
    const src = images[name]?.src;
    if (!src) return null;
    return src.startsWith("data:") ? src : assetUrl ? assetUrl(src) : null;
  };
  const sizes = useImageSizes(Object.keys(images).map(imageUrl).filter((u): u is string => !!u));
  const scenes = Object.keys(game.scenes ?? {});
  const [sceneName, setSceneName] = useState(scenes[0] ?? "");
  const [selected, setSelected] = useState<number | null>(null);
  const [brush, setBrush] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ index: number; dx: number; dy: number; moved: boolean } | null>(null);
  const painting = useRef(false);
  const scene = game.scenes?.[sceneName];
  const prefabs = game.prefabs ?? {};
  const [vw, vh] = game.size ?? [480, 270];
  const bounds = scene?.bounds ?? [0, 0, vw, vh];
  const [panelW, setPanelW] = useState(560);
  const scale = Math.min(3, panelW / bounds[2]);

  const update = (f: (s: Scene) => void) => {
    const next = structuredClone(game);
    f(next.scenes![sceneName]);
    onChange(next);
  };

  const toWorld = (clientX: number, clientY: number) => {
    const r = box.current!.getBoundingClientRect();
    return [(clientX - r.left) / scale + bounds[0], (clientY - r.top) / scale + bounds[1]] as const;
  };

  const paint = (clientX: number, clientY: number) => {
    const map = scene?.tilemap;
    if (!map || brush === null) return;
    const [x, y] = toWorld(clientX, clientY);
    const col = Math.floor((x - (map.origin?.[0] ?? 0)) / map.tile[0]);
    const row = Math.floor((y - (map.origin?.[1] ?? 0)) / map.tile[1]);
    if (row < 0 || col < 0 || row > 200 || col > 400) return;
    if ((map.rows[row]?.[col] ?? ".") === brush) return;
    update((s) => {
      const rows = s.tilemap!.rows;
      while (rows.length <= row) rows.push("");
      rows[row] = rows[row].padEnd(col + 1, ".");
      rows[row] = rows[row].slice(0, col) + brush + rows[row].slice(col + 1);
    });
  };

  const entities = useMemo(() => (scene?.entities ?? []).map((e) => resolved(e, prefabs)), [scene, prefabs]);
  if (!scene) return <p className="faint">This game has no scenes.</p>;
  const sel = selected !== null ? scene.entities?.[selected] : undefined;
  const legend = scene.tilemap?.legend ?? {};
  const tileColor = (c: string) => {
    const t = legend[c];
    if (!t) return null;
    if (typeof t === "string") return prefabs[t]?.color ?? "#ffffff55"; // a prefab: its colour
    return t.color ?? (t.image ? "#ffffff22" : null);
  };

  const setField = (k: string, v: unknown) =>
    update((s) => {
      const e = s.entities![selected!];
      if (v === undefined || v === "") delete e[k];
      else e[k] = v;
    });

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        {scenes.length > 1 && (
          <select value={sceneName} onChange={(e) => (setSceneName(e.target.value), setSelected(null))} aria-label="Scene" style={{ width: "auto" }}>
            {scenes.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
        <select
          value=""
          aria-label="Add"
          style={{ width: "auto" }}
          onChange={(e) => {
            const v = e.target.value;
            if (!v) return;
            const center: [number, number] = [snap(bounds[0] + bounds[2] / 2), snap(bounds[1] + bounds[3] / 3)];
            const ent: Entity = v.startsWith("prefab:") ? { prefab: v.slice(7), pos: center } : { ...PIECES[Number(v)].make(), pos: center };
            update((s) => (s.entities = [...(s.entities ?? []), ent]));
            setSelected(scene.entities?.length ?? 0);
          }}
        >
          <option value="">+ Add…</option>
          {PIECES.map((p, i) => (
            <option key={p.label} value={i}>
              {p.label}
            </option>
          ))}
          {Object.keys(prefabs).map((p) => (
            <option key={p} value={`prefab:${p}`}>
              {p} (prefab)
            </option>
          ))}
        </select>
        {scene.tilemap ? (
          <>
            <span className="faint">Paint:</span>
            {[...Object.keys(legend), "."].map((c) => (
              <button key={c} className={`btn ${brush === c ? "btn-primary" : ""}`} onClick={() => setBrush(brush === c ? null : c)} title={c === "." ? "Erase" : typeof legend[c] === "string" ? `prefab ${legend[c]}` : "tile"}>
                <span style={{ display: "inline-block", width: 12, height: 12, background: (c !== "." && tileColor(c)) || "transparent", border: "1px solid var(--line-2)", marginRight: 4, verticalAlign: "-2px" }} />
                {c === "." ? "erase" : typeof legend[c] === "string" ? String(legend[c]) : c}
              </button>
            ))}
          </>
        ) : (
          <button
            className="btn"
            onClick={() =>
              update((s) => {
                const cols = Math.ceil(bounds[2] / 24);
                const rows = Math.ceil(bounds[3] / 24);
                s.tilemap = { tile: [24, 24], rows: Array.from({ length: rows }, (_, i) => (i === rows - 1 ? "#" : ".").repeat(cols)), legend: { "#": { color: "#3a3f58" } } };
              })
            }
          >
            Add tile grid
          </button>
        )}
      </div>

      <div
        ref={(el) => {
          if (el && Math.abs(el.clientWidth - panelW) > 4) setPanelW(el.clientWidth);
        }}
        style={{ width: "100%", overflow: "auto" }}
      >
        <div
          ref={box}
          style={{ position: "relative", width: bounds[2] * scale, height: bounds[3] * scale, background: scene.background ?? game.background ?? "#000", backgroundImage: "linear-gradient(#ffffff0d 1px, transparent 1px), linear-gradient(90deg, #ffffff0d 1px, transparent 1px)", backgroundSize: `${24 * scale}px ${24 * scale}px`, cursor: brush !== null ? "crosshair" : "default", touchAction: "none", userSelect: "none" }}
          onPointerDown={(e) => {
            if (brush !== null) {
              painting.current = true;
              paint(e.clientX, e.clientY);
            } else if (e.target === box.current) setSelected(null);
          }}
          onPointerMove={(e) => {
            if (painting.current) return paint(e.clientX, e.clientY);
            const d = drag.current;
            if (!d) return;
            const [x, y] = toWorld(e.clientX, e.clientY);
            d.moved = true;
            update((s) => {
              const ent = s.entities![d.index];
              ent.pos = [snap(x - d.dx), snap(y - d.dy)];
            });
          }}
          onPointerUp={() => {
            painting.current = false;
            drag.current = null;
          }}
          onPointerLeave={() => {
            painting.current = false;
            drag.current = null;
          }}
        >
          {/* Tiles */}
          {scene.tilemap?.rows.flatMap((row, r) =>
            [...row].map((c, col) => {
              if (c === ".") return null;
              const t = legend[c];
              const m = scene.tilemap!;
              const x = ((m.origin?.[0] ?? 0) + col * m.tile[0] - bounds[0]) * scale;
              const y = ((m.origin?.[1] ?? 0) + r * m.tile[1] - bounds[1]) * scale;
              const pre = typeof t === "string" ? resolved({ prefab: t }, prefabs) : null;
              const w = (pre?.size?.[0] ?? m.tile[0]) * scale;
              const h = (pre?.size?.[1] ?? m.tile[1]) * scale;
              return (
                <div
                  key={`${r}-${col}`}
                  style={{ position: "absolute", left: x, top: y, width: w, height: h, pointerEvents: "none", background: pre ? (pre.color ?? "#ffffff33") : (tileColor(c) ?? "#ff00ff55"), borderRadius: pre?.shape === "circle" ? "50%" : 0, outline: pre ? "1px dashed #ffffff55" : undefined }}
                />
              );
            }),
          )}
          {/* Entities */}
          {entities.map((e, i) => {
            const [x, y] = e.pos ?? [0, 0];
            const [w, h] = e.size ?? [16, 16];
            const left = (e.hud ? x : x - bounds[0]) * scale;
            const top = (e.hud ? y : y - bounds[1]) * scale;
            return (
              <div
                key={i}
                onPointerDown={(ev) => {
                  if (brush !== null) return;
                  ev.stopPropagation();
                  setSelected(i);
                  const [wx, wy] = toWorld(ev.clientX, ev.clientY);
                  drag.current = { index: i, dx: wx - x, dy: wy - y, moved: false };
                }}
                title={[e.id, ...(e.tags ?? []), e.prefab ? `(${e.prefab})` : ""].filter(Boolean).join(" ")}
                style={{
                  position: "absolute",
                  left,
                  top,
                  width: w * scale,
                  height: h * scale,
                  background: e.text ? "transparent" : (e.color ?? (e.sprite ? "#ffffff22" : "transparent")),
                  borderRadius: e.shape === "circle" ? "50%" : 2,
                  outline: selected === i ? "2px solid var(--brand)" : e.sensor || !e.color ? "1px dashed #ffffff66" : "none",
                  color: e.text?.color ?? "#fff",
                  font: `600 ${(e.text?.size ?? 12) * scale}px system-ui`,
                  textAlign: (e.text?.align as "left") ?? "center",
                  overflow: "hidden",
                  whiteSpace: "nowrap",
                  cursor: brush !== null ? "crosshair" : "move",
                  zIndex: e.hud ? 2 : 1,
                }}
              >
                {e.sprite && imageUrl(e.sprite.image) ? <Sprite url={imageUrl(e.sprite.image)!} frame={images[e.sprite.image]?.frame} index={e.sprite.frame ?? 0} natural={sizes[imageUrl(e.sprite.image)!]} w={w * scale} h={h * scale} /> : (e.text?.value ?? (e.sprite ? e.sprite.image : ""))}
              </div>
            );
          })}
        </div>
      </div>
      <p className="faint" style={{ margin: 0 }}>Drag to move (snaps to {GRID} px). Click to edit. Dashed outlines are sensors or prefabs on the tile grid.</p>

      {sel && selected !== null && (
        <div className="card stack" style={{ gap: 8, background: "var(--bg-3)" }}>
          <div className="card-head">
            <h3>{sel.id ?? sel.prefab ?? (sel.tags ?? [])[0] ?? `Entity ${selected + 1}`}</h3>
            <button
              className="btn"
              onClick={() => {
                update((s) => s.entities!.splice(selected, 1));
                setSelected(null);
              }}
            >
              Delete
            </button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 8 }}>
            <label className="stack" style={{ gap: 2 }}>
              <span className="faint">Tags</span>
              <input value={(sel.tags ?? []).join(", ")} onChange={(e) => setField("tags", e.target.value.split(",").map((t) => t.trim()).filter(Boolean))} />
            </label>
            <label className="stack" style={{ gap: 2 }}>
              <span className="faint">Name (id)</span>
              <input value={sel.id ?? ""} onChange={(e) => setField("id", e.target.value || undefined)} />
            </label>
            {(["x", "y"] as const).map((k, j) => (
              <label key={k} className="stack" style={{ gap: 2 }}>
                <span className="faint">{k}</span>
                <input inputMode="numeric" value={sel.pos?.[j] ?? 0} onChange={(e) => setField("pos", j === 0 ? [Number(e.target.value), sel.pos?.[1] ?? 0] : [sel.pos?.[0] ?? 0, Number(e.target.value)])} />
              </label>
            ))}
            {(["width", "height"] as const).map((k, j) => (
              <label key={k} className="stack" style={{ gap: 2 }}>
                <span className="faint">{k}</span>
                <input inputMode="numeric" value={sel.size?.[j] ?? ""} placeholder={sel.prefab ? "from prefab" : "16"} onChange={(e) => setField("size", j === 0 ? [Number(e.target.value), sel.size?.[1] ?? 16] : [sel.size?.[0] ?? 16, Number(e.target.value)])} />
              </label>
            ))}
            <label className="stack" style={{ gap: 2 }}>
              <span className="faint">Colour</span>
              <input type="color" value={/^#[0-9a-f]{6}$/i.test(sel.color ?? "") ? sel.color : "#ffffff"} onChange={(e) => setField("color", e.target.value)} />
            </label>
            <label className="stack" style={{ gap: 2 }}>
              <span className="faint">Shape</span>
              <select value={sel.shape ?? "rect"} onChange={(e) => setField("shape", e.target.value === "rect" ? undefined : e.target.value)}>
                <option value="rect">box</option>
                <option value="circle">circle</option>
              </select>
            </label>
            <label className="stack" style={{ gap: 2 }}>
              <span className="faint">Physics</span>
              <select value={sel.body ?? "none"} onChange={(e) => setField("body", e.target.value === "none" ? undefined : e.target.value)}>
                <option value="none">none (moves freely)</option>
                <option value="static">solid, fixed (wall)</option>
                <option value="dynamic">solid, falls (player)</option>
                <option value="kinematic">solid, moves (platform)</option>
              </select>
            </label>
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input type="checkbox" checked={!!sel.sensor} onChange={(e) => setField("sensor", e.target.checked || undefined)} /> Sensor (touches, doesn&apos;t block)
            </label>
            <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input type="checkbox" checked={!!sel.hud} onChange={(e) => setField("hud", e.target.checked || undefined)} /> On screen (HUD)
            </label>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 8 }}>
            <label className="stack" style={{ gap: 2 }}>
              <span className="faint">Picture</span>
              <select
                value={sel.sprite?.image ?? ""}
                onChange={(e) => {
                  const v = e.target.value;
                  if (!v) return setField("sprite", undefined);
                  if (v.startsWith("file:")) {
                    const file = v.slice(5);
                    const name = file.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]/g, "_");
                    const next = structuredClone(game);
                    next.assets = { ...(next.assets ?? {}), images: { ...(next.assets?.images ?? {}), [name]: { src: file } } };
                    next.scenes![sceneName].entities![selected!].sprite = { image: name };
                    onChange(next);
                  } else setField("sprite", { image: v });
                }}
              >
                <option value="">none (colour)</option>
                {Object.keys(images).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
                {uploads
                  .filter((u) => IMAGE_FILE.test(u) && !Object.values(images).some((i) => i.src === u))
                  .map((u) => (
                    <option key={u} value={"file:" + u}>
                      {u} (uploaded)
                    </option>
                  ))}
              </select>
            </label>
            {sel.sprite && (
              <>
                <label className="stack" style={{ gap: 2 }}>
                  <span className="faint">Sheet frame size</span>
                  <input
                    placeholder="whole image, or 16x16"
                    defaultValue={images[sel.sprite.image]?.frame?.join("x") ?? ""}
                    onBlur={(e) => {
                      const m = e.target.value.match(/^(\d+)\s*x\s*(\d+)$/);
                      const next = structuredClone(game);
                      const img = next.assets?.images?.[sel.sprite!.image];
                      if (!img) return;
                      if (m) img.frame = [Number(m[1]), Number(m[2])];
                      else if (!e.target.value.trim()) delete img.frame;
                      onChange(next);
                    }}
                  />
                </label>
                {images[sel.sprite.image]?.frame && (
                  <label className="stack" style={{ gap: 2 }}>
                    <span className="faint">Frame</span>
                    <input inputMode="numeric" value={sel.sprite.frame ?? 0} onChange={(e) => setField("sprite", { ...sel.sprite!, frame: Number(e.target.value) || 0 })} />
                  </label>
                )}
              </>
            )}
          </div>
          <label className="stack" style={{ gap: 2 }}>
            <span className="faint">Text (use {"{score}"} for a variable)</span>
            <input value={sel.text?.value ?? ""} onChange={(e) => setField("text", e.target.value ? { ...(sel.text ?? { size: 13, color: "#ffffff" }), value: e.target.value } : undefined)} />
          </label>
          <div className="stack" style={{ gap: 4 }}>
            <span className="faint">Behaviours</span>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {(sel.behaviours ?? []).map((b, j) => (
                <span key={j} className="chip">
                  {String(b.type)}
                  <button aria-label={`Remove ${String(b.type)}`} style={{ border: 0, background: "none", color: "inherit", cursor: "pointer" }} onClick={() => setField("behaviours", (sel.behaviours ?? []).filter((_, k) => k !== j))}>
                    ×
                  </button>
                </span>
              ))}
              <select value="" aria-label="Add behaviour" style={{ width: "auto" }} onChange={(e) => e.target.value && setField("behaviours", [...(sel.behaviours ?? []), BEHAVIOURS[e.target.value]])}>
                <option value="">+ behaviour</option>
                {Object.keys(BEHAVIOURS).map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** An image, or one frame of a sprite sheet, stretched to the entity's box. */
function Sprite({ url, frame, index, natural, w, h }: { url: string; frame?: [number, number]; index: number; natural?: [number, number]; w: number; h: number }) {
  if (!frame || !natural) return <img src={url} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "fill", imageRendering: "pixelated", pointerEvents: "none" }} />;
  const cols = Math.max(1, Math.floor(natural[0] / frame[0]));
  const sx = w / frame[0];
  const sy = h / frame[1];
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        backgroundImage: "url(" + JSON.stringify(url) + ")",
        backgroundSize: natural[0] * sx + "px " + natural[1] * sy + "px",
        backgroundPosition: -(index % cols) * frame[0] * sx + "px " + -Math.floor(index / cols) * frame[1] * sy + "px",
        imageRendering: "pixelated",
        pointerEvents: "none",
      }}
    />
  );
}
