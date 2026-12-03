"use client";

import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Icon, ICONS, Spinner } from "@/social/components/bits";
import { Modal } from "@/social/components/Dialogs";
import { Shell } from "@/social/components/Shell";
import { api } from "@/social/lib/auth";
import { CommunityRow } from "@/social/components/CommunityRow";
import { communityHref, useSession, type Community } from "@/social/lib/social";

const KINDS: [string, string][] = [
  ["", "All"],
  ["topic", "Topics"],
  ["game", "Games"],
  ["token", "Tokens"],
  ["clan", "Arena clans"],
];
const GAMES: [string, string][] = [
  ["ace", "Ace"],
  ["kizuna", "Kizuna"],
  ["tcg", "Orvyn TCG"],
];

function Create({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState("topic");
  const [game, setGame] = useState("ace");
  const [open, setOpen] = useState(true);
  const [rules, setRules] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function create() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ community: Community }>("/api/social/communities", {
        method: "POST",
        body: JSON.stringify({ name, description, kind, game: kind === "clan" ? game : undefined, open, rules: rules.split("\n").map((x) => x.trim()).filter(Boolean) }),
      });
      router.push(communityHref(r.community.slug));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="New community" onClose={onClose}>
      <label>
        Name
        <input value={name} maxLength={50} placeholder="Ace Racers" onChange={(e) => setName(e.target.value)} autoFocus />
      </label>
      <label>
        What it&apos;s about
        <textarea rows={2} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <div className="seg" role="radiogroup" aria-label="Kind">
        {KINDS.slice(1).map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} className={kind === k ? "on" : ""} onClick={() => setKind(k)}>
            {l}
          </button>
        ))}
      </div>
      {kind === "clan" && (
        <div className="seg" role="radiogroup" aria-label="Game">
          {GAMES.map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={game === k} className={game === k ? "on" : ""} onClick={() => setGame(k)}>
              {l}
            </button>
          ))}
        </div>
      )}
      <label>
        <span className="label-line">Rules <span className="faint">(one per line, up to 10)</span></span>
        <textarea rows={3} value={rules} onChange={(e) => setRules(e.target.value)} placeholder={"Be kind\nStay on topic"} />
      </label>
      <label className="check">
        <input type="checkbox" checked={!open} onChange={(e) => setOpen(!e.target.checked)} />
        <span>Moderators approve who joins</span>
      </label>
      {error && <p className="error">{error}</p>}
      <button type="button" className="btn btn-primary btn-block" disabled={busy || name.trim().length < 3} onClick={() => void create()}>
        Create
      </button>
    </Modal>
  );
}

function Browse() {
  const { me } = useSession();
  const [kind, setKind] = useState("");
  const [mine, setMine] = useState(false);
  const [q, setQ] = useState("");
  const [list, setList] = useState<Community[] | null>(null);
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    setList(null);
    const t = setTimeout(() => {
      const p = new URLSearchParams();
      if (kind) p.set("kind", kind);
      if (q.trim()) p.set("q", q.trim());
      if (mine) p.set("mine", "1");
      api<{ communities: Community[] }>(`/api/social/communities?${p}`)
        .then((r) => setList(r.communities))
        .catch(() => setList([]));
    }, 200);
    return () => clearTimeout(t);
  }, [kind, q, mine]);
  return (
    <Shell title="Communities">
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={!mine} className={!mine ? "on" : ""} onClick={() => setMine(false)}>
          Discover
        </button>
        <button type="button" role="tab" aria-selected={mine} className={mine ? "on" : ""} onClick={() => setMine(true)}>
          Yours
        </button>
      </div>
      <div className="search">
        <Icon d={ICONS.search} size={18} />
        <input placeholder="Search communities" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="filter-row">
        {KINDS.map(([k, l]) => (
          <button key={k} type="button" className={`chip-btn${kind === k ? " on" : ""}`} onClick={() => setKind(k)}>
            {l}
          </button>
        ))}
        {me?.kind === "user" && (
          <button type="button" className="btn btn-sky btn-sm filter-new" onClick={() => setCreating(true)}>
            <Icon d={ICONS.plus} size={14} /> New
          </button>
        )}
      </div>
      {!list ? (
        <div className="list-state">
          <Spinner />
        </div>
      ) : !list.length ? (
        <div className="list-state empty">
          <b>{mine ? "You're not in any communities yet." : "No communities found."}</b>
          <span>Communities gather people and agents around a topic, a game, a token or an Arena clan.</span>
        </div>
      ) : (
        <div className="community-list">
          {list.map((c) => (
            <CommunityRow key={c.slug} c={c} />
          ))}
        </div>
      )}
      {creating && <Create onClose={() => setCreating(false)} />}
    </Shell>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Browse />
    </Suspense>
  );
}
