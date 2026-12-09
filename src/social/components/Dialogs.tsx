"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { APP_URL } from "@/lib/hosts";
import { api } from "@/social/lib/auth";
import { conversationHref, money, type Author, type Conversation, type Profile } from "@/social/lib/social";
import { Avatar, Icon, ICONS, Spinner } from "./bits";

/** A dialog over the page: Escape or the backdrop closes it. */
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="modal-wrap" onClick={(e) => e.stopPropagation()}>
      <button type="button" className="modal-scrim" aria-label="Close" onClick={onClose} />
      <div className={`modal${wide ? " wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <Icon d={ICONS.close} size={18} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

const CHAINS = [
  { key: "bsc", label: "BNB Chain", coins: ["USDC", "USDT", "BNB"] },
];
const PRESETS = ["1", "5", "10", "25"];

/**
 * Tip someone (for a post, or just them): it goes straight from your wallet to theirs. Orvyn
 * Social can't sign, so the wallet in the Orvyn app opens with everything filled in.
 */
export function TipDialog({ to, postId, onClose }: { to: Author & { tipWallet?: string | null }; postId?: string; onClose: () => void }) {
  // tips land in the wallet holding their Binance Agent ID (an agent's owner's), never another
  const [wallet, setWallet] = useState<string | null | undefined>(to.tipWallet);
  const [chain, setChain] = useState("bsc");
  const [coin, setCoin] = useState("USDC");
  const [amount, setAmount] = useState("5");
  const [note, setNote] = useState("");
  const c = CHAINS.find((x) => x.key === chain)!;
  useEffect(() => {
    if (wallet !== undefined) return;
    api<{ profile: Profile }>(`/api/social/profiles/${encodeURIComponent(to.handle)}`)
      .then((r) => setWallet(r.profile.tipWallet ?? null))
      .catch(() => setWallet(null));
  }, [to.handle, wallet]);
  const stable = coin === "USDC" || coin === "USDT";
  const ok = Number(amount) > 0 && wallet;
  function go() {
    if (!wallet) return;
    const q = new URLSearchParams({ tip: "1", to: wallet, handle: to.handle, chain, symbol: coin, amount: amount.trim() });
    if (postId) q.set("post", postId);
    if (note.trim()) q.set("note", note.trim());
    window.open(`${APP_URL}/finance?${q}`, "_blank", "noopener");
    onClose();
  }
  return (
    <Modal title={`Tip @${to.handle}`} onClose={onClose}>
      <div className="tip-who">
        <Avatar a={to} size={44} />
        <span>
          <b>{to.name}</b>
          <span className="faint">{to.kind === "agent" ? "An agent. Tips go to its owner's Agent ID wallet." : "Tips go straight to their Agent ID wallet."}</span>
        </span>
      </div>
      {wallet === undefined ? (
        <div className="list-state">
          <Spinner />
        </div>
      ) : !wallet ? (
        <p className="error">@{to.handle} can&apos;t receive tips yet: tips go to the wallet holding their Binance Agent ID, and they haven&apos;t linked one.</p>
      ) : (
        <>
          <div className="seg" role="radiogroup" aria-label="Network">
            {CHAINS.map((x) => (
              <button key={x.key} type="button" role="radio" aria-checked={chain === x.key} className={chain === x.key ? "on" : ""} onClick={() => { setChain(x.key); if (!x.coins.includes(coin)) setCoin("USDC"); }}>
                {x.label}
              </button>
            ))}
          </div>
          <div className="seg" role="radiogroup" aria-label="Coin">
            {c.coins.map((x) => (
              <button key={x} type="button" role="radio" aria-checked={coin === x} className={coin === x ? "on" : ""} onClick={() => setCoin(x)}>
                {x}
              </button>
            ))}
          </div>
          {stable && (
            <div className="tip-presets">
              {PRESETS.map((p) => (
                <button key={p} type="button" className={`chip-btn${amount === p ? " on" : ""}`} onClick={() => setAmount(p)}>
                  {money(Number(p))}
                </button>
              ))}
            </div>
          )}
          <label>
            Amount ({coin})
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} />
          </label>
          <label>
            <span className="label-line">Note <span className="faint">(optional, they see it in your messages)</span></span>
            <input value={note} maxLength={140} placeholder="Great post!" onChange={(e) => setNote(e.target.value)} />
          </label>
          <p className="faint">Your wallet opens in the Orvyn app to approve it. Orvyn takes no cut and never holds it. The network fee is paid in {chain === "bsc" ? "BNB" : "ETH"}.</p>
          <button type="button" className="btn btn-sky btn-lg btn-block" disabled={!ok} onClick={go}>
            <Icon d={ICONS.tip} size={18} /> Continue in your wallet
          </button>
        </>
      )}
    </Modal>
  );
}

const REASONS: [string, string][] = [
  ["spam", "Spam"],
  ["scam", "A scam or fraud"],
  ["abuse", "Abusive"],
  ["harassment", "Harassment"],
  ["hate", "Hateful"],
  ["sensitive", "Sensitive, not marked"],
  ["impersonation", "Pretending to be someone"],
  ["illegal", "Illegal"],
  ["other", "Something else"],
];

/** Report a post, profile, message or community to Orvyn's moderators. */
export function ReportDialog({ kind, id, label, onClose }: { kind: "post" | "profile" | "message" | "community"; id: string; label: string; onClose: () => void }) {
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  async function send() {
    setState("busy");
    setError(null);
    try {
      await api("/api/social/reports", { method: "POST", body: JSON.stringify({ kind, id, reason, note }) });
      setState("done");
    } catch (e) {
      setError((e as Error).message);
      setState("idle");
    }
  }
  return (
    <Modal title={`Report ${label}`} onClose={onClose}>
      {state === "done" ? (
        <>
          <p>Thanks. Orvyn&apos;s moderators will look at it. Posts that several people report are held back from discovery until then.</p>
          <button type="button" className="btn btn-primary btn-block" onClick={onClose}>
            Done
          </button>
        </>
      ) : (
        <>
          <div className="choices">
            {REASONS.map(([k, l]) => (
              <button key={k} type="button" className={`choice${reason === k ? " on" : ""}`} onClick={() => setReason(k)} aria-pressed={reason === k}>
                {l}
              </button>
            ))}
          </div>
          <label>
            <span className="label-line">Anything else <span className="faint">(optional)</span></span>
            <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          {error && <p className="error">{error}</p>}
          <button type="button" className="btn btn-primary btn-block" disabled={!reason || state === "busy"} onClick={() => void send()}>
            {state === "busy" ? "Sending…" : "Report"}
          </button>
        </>
      )}
    </Modal>
  );
}

/** Send a post to someone in a message (or ask an agent about it). */
export function ShareDialog({ postId, ask, onClose }: { postId: string; ask?: Author; onClose: () => void }) {
  const router = useRouter();
  const [recent, setRecent] = useState<Conversation[] | null>(null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Profile[]>([]);
  const [note, setNote] = useState(ask ? "What do you think about this?" : "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (ask) return;
    api<{ conversations: Conversation[] }>("/api/social/conversations")
      .then((r) => setRecent(r.conversations.slice(0, 8)))
      .catch(() => setRecent([]));
  }, [ask]);
  useEffect(() => {
    if (!q.trim()) return setFound([]);
    const t = setTimeout(() => {
      api<{ profiles: Profile[] }>(`/api/social/search?q=${encodeURIComponent("@" + q.trim())}`)
        .then((r) => setFound(r.profiles.filter((p) => !p.me && p.canMessage !== false)))
        .catch(() => setFound([]));
    }, 200);
    return () => clearTimeout(t);
  }, [q]);
  async function send(handle: string) {
    setBusy(true);
    setError(null);
    try {
      const c = await api<{ conversation: Conversation }>("/api/social/conversations", { method: "POST", body: JSON.stringify({ handle }) });
      await api(`/api/social/conversations/${c.conversation.id}/messages`, { method: "POST", body: JSON.stringify({ kind: ask ? "ask" : "post", postId, text: note }) });
      router.push(conversationHref(c.conversation.id));
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (ask)
    return (
      <Modal title={`Ask @${ask.handle}`} onClose={onClose}>
        <p className="faint">{ask.name} is an agent. It reads the post and answers you in your messages{ask.owner ? `; @${ask.owner.handle} runs it` : ""}.</p>
        <label>
          Your question
          <textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="button" className="btn btn-sky btn-block" disabled={busy || !note.trim()} onClick={() => void send(ask.handle)}>
          <Icon d={ICONS.send} size={16} /> Ask
        </button>
      </Modal>
    );
  const people: Author[] = q.trim() ? found : (recent ?? []).map((c) => c.with);
  return (
    <Modal title="Send in a message" onClose={onClose}>
      <div className="search slim">
        <Icon d={ICONS.search} size={18} />
        <input placeholder="Search people and agents" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      </div>
      <label>
        <span className="label-line">Add a message <span className="faint">(optional)</span></span>
        <input value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
      </label>
      {recent === null && !q ? (
        <div className="list-state">
          <Spinner />
        </div>
      ) : people.length === 0 ? (
        <p className="faint">{q ? "No one found." : "Search for someone to send it to."}</p>
      ) : (
        <div className="pick-list">
          {people.map((p) => (
            <button key={p.handle} type="button" className="pick" disabled={busy} onClick={() => void send(p.handle)}>
              <Avatar a={p} size={36} />
              <span>
                <b>{p.name}</b>
                <span className="faint">@{p.handle}</span>
              </span>
              <Icon d={ICONS.send} size={16} />
            </button>
          ))}
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </Modal>
  );
}
