"use client";

import { useEffect, useMemo, useState } from "react";

type Data = {
  name: string;
  description: string;
  total: number;
  traits: string[];
  values: string[][];
  counts: number[][];
  /** [id, rarity rank, value index per trait (-1 = none)] */
  pieces: number[][];
};
type Meta = {
  total: number;
  traits: number;
  json: string;
  rarity: string;
  previews: string;
};

const PAGE = 96;
// The filters people reach for first; the rest sit behind "More traits".
const MAIN = [
  "Character",
  "House",
  "Background",
  "Hairstyle",
  "Outfit",
  "Accessory",
];

export function Genesis({ meta }: { meta: Meta }) {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pick, setPick] = useState<Record<number, number>>({});
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"id" | "rare">("id");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<number[] | null>(null);
  const [more, setMore] = useState(false);

  useEffect(() => {
    fetch(meta.json)
      .then((r) =>
        r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)),
      )
      .then(setData)
      .catch((e: Error) => setErr(e.message));
  }, [meta.json]);

  const list = useMemo(() => {
    if (!data) return [];
    const n = q.trim().replace(/^#/, "");
    let l = data.pieces.filter(
      (p) =>
        Object.entries(pick).every(([t, v]) => p[2 + +t] === v) &&
        (!n || String(p[0]).startsWith(n)),
    );
    if (sort === "rare") l = [...l].sort((a, b) => a[1] - b[1]);
    return l;
  }, [data, pick, q, sort]);

  useEffect(() => setShown(PAGE), [pick, q, sort]);

  if (err)
    return (
      <p className="mm-empty">Couldn&apos;t load the collection ({err}).</p>
    );
  if (!data) return <p className="mm-empty">Loading the collection…</p>;

  const traitIdx = (name: string) => data.traits.indexOf(name);
  const visible = data.traits
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => (more ? t !== "Edition" : MAIN.includes(t)));
  const active = Object.keys(pick).length;
  const pct = (t: number, v: number) =>
    ((data.counts[t][v] / data.total) * 100).toFixed(1);

  return (
    <>
      <header className="mm-head">
        <div>
          <h1>{data.name}</h1>
          <p>{data.description}</p>
        </div>
        <div className="mm-head-acts">
          <a className="mm-btn soft" href={meta.rarity} download>
            Trait counts (CSV)
          </a>
        </div>
      </header>
      <div className="mm-gstats">
        <div>
          <b>{data.total.toLocaleString("en-US")}</b>
          <span>pieces</span>
        </div>
        <div>
          <b>
            {data.counts[traitIdx("Character")]?.filter((c) => c === 1)
              .length ?? 8}
          </b>
          <span>one-of-one cast</span>
        </div>
        <div>
          <b>{data.traits.length}</b>
          <span>traits</span>
        </div>
        <div>
          <b>{data.values.reduce((n, v) => n + v.length, 0)}</b>
          <span>trait values</span>
        </div>
      </div>
      <p className="mm-faint mm-under">
        Previews here are 480 px. Full-size originals are in the kit at{" "}
        <span className="mm-mono">
          10 Orvyn Genesis/images/&lt;number&gt;.png
        </span>
        . Nothing about price, mint or launch goes out until it&apos;s
        announced.
      </p>

      <div className="mm-gfilters">
        <label className="mm-search small">
          <span className="mm-sr">Find a number</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value.replace(/[^\d#]/g, ""))}
            placeholder="#  number"
            inputMode="numeric"
          />
        </label>
        {visible.map(({ t, i }) => (
          <label key={t} className="mm-select">
            <span>{t}</span>
            <select
              value={pick[i] ?? ""}
              onChange={(e) =>
                setPick((p) => {
                  const n = { ...p };
                  if (e.target.value === "") delete n[i];
                  else n[i] = +e.target.value;
                  return n;
                })
              }
            >
              <option value="">Any</option>
              {data.values[i]
                .map((v, vi) => ({ v, vi }))
                .sort((a, b) => data.counts[i][a.vi] - data.counts[i][b.vi])
                .map(({ v, vi }) => (
                  <option key={v} value={vi}>
                    {v} ({data.counts[i][vi]})
                  </option>
                ))}
            </select>
          </label>
        ))}
        <button
          type="button"
          className="mm-btn soft sm"
          onClick={() => setMore((m) => !m)}
        >
          {more ? "Fewer traits" : "More traits"}
        </button>
      </div>
      <div className="mm-gbar">
        <span className="mm-faint">
          {list.length.toLocaleString("en-US")}{" "}
          {list.length === 1 ? "piece" : "pieces"}
          {active ? ` · ${active} filter${active > 1 ? "s" : ""}` : ""}
        </span>
        {active > 0 && (
          <button type="button" className="mm-link" onClick={() => setPick({})}>
            Clear filters
          </button>
        )}
        <div className="mm-seg small">
          <button
            type="button"
            className={sort === "id" ? "on" : ""}
            onClick={() => setSort("id")}
          >
            By number
          </button>
          <button
            type="button"
            className={sort === "rare" ? "on" : ""}
            onClick={() => setSort("rare")}
          >
            Rarest first
          </button>
        </div>
      </div>

      <div className="mm-ggrid">
        {list.slice(0, shown).map((p) => (
          <button
            key={p[0]}
            type="button"
            className="mm-gcard"
            onClick={() => setOpen(p)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`${meta.previews}${p[0]}.jpg`}
              alt={`Orvyn Genesis #${p[0]}`}
              loading="lazy"
              decoding="async"
            />
            <span>
              <b>#{p[0]}</b>
              <span className="mm-faint">
                {data.values[traitIdx("Character")]?.[
                  p[2 + traitIdx("Character")]
                ] ?? ""}
              </span>
            </span>
          </button>
        ))}
      </div>
      {shown < list.length && (
        <div className="mm-more">
          <button
            type="button"
            className="mm-btn soft"
            onClick={() => setShown((s) => s + PAGE * 2)}
          >
            Show more ({(list.length - shown).toLocaleString("en-US")} left)
          </button>
        </div>
      )}

      {open && (
        <div
          className="mm-viewer"
          role="dialog"
          aria-modal
          aria-label={`Orvyn Genesis #${open[0]}`}
        >
          <button
            type="button"
            className="mm-scrim"
            aria-label="Close"
            onClick={() => setOpen(null)}
          />
          <div className="mm-viewer-panel">
            <div className="mm-viewer-stage">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="mm-thumb contain"
                src={`${meta.previews}${open[0]}.jpg`}
                alt={`Orvyn Genesis #${open[0]}`}
              />
            </div>
            <aside className="mm-viewer-side">
              <div className="mm-viewer-top">
                <span className="mm-eyebrow">Orvyn Genesis</span>
                <button
                  type="button"
                  className="mm-icon"
                  onClick={() => setOpen(null)}
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>
              <h2>#{open[0]}</h2>
              <p className="mm-faint">
                Rarity rank {open[1].toLocaleString("en-US")} of{" "}
                {data.total.toLocaleString("en-US")}
              </p>
              <div className="mm-traits">
                {data.traits.map((t, i) =>
                  open[2 + i] < 0 ? null : (
                    <div key={t}>
                      <span className="mm-faint">{t}</span>
                      <b>{data.values[i][open[2 + i]]}</b>
                      <span className="mm-mono">{pct(i, open[2 + i])}%</span>
                    </div>
                  ),
                )}
              </div>
              <a
                className="mm-btn soft"
                href={`${meta.previews}${open[0]}.jpg`}
                download={`orvyn-genesis-${open[0]}-preview.jpg`}
              >
                Download preview (480 px)
              </a>
            </aside>
          </div>
        </div>
      )}
    </>
  );
}
