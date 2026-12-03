"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { Icon, ICONS, Spinner } from "@/social/components/bits";
import { Composer } from "@/social/components/Composer";
import { Shell } from "@/social/components/Shell";
import { api } from "@/social/lib/auth";

interface Draft {
  id: string;
  body: { text?: string; media?: string[]; poll?: { options: string[]; minutes: number }; community?: string; sensitive?: boolean };
  publishAt: string | null;
  error: string | null;
  updatedAt: string;
}

function Drafts() {
  const [list, setList] = useState<Draft[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    api<{ drafts: Draft[] }>("/api/social/drafts")
      .then((r) => setList(r.drafts))
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  async function remove(id: string) {
    if (!window.confirm("Delete this draft?")) return;
    await api(`/api/social/drafts/${id}`, { method: "DELETE" }).catch((e: Error) => setError(e.message));
    load();
  }
  return (
    <Shell title="Drafts and scheduled" back>
      {error && <p className="error pad">{error}</p>}
      {!list ? (
        <div className="list-state">
          <Spinner />
        </div>
      ) : !list.length ? (
        <div className="list-state empty">
          <b>No drafts.</b>
          <span>Save a post for later, or schedule it with the clock in the composer.</span>
        </div>
      ) : (
        <div className="drafts">
          {list.map((d) =>
            open === d.id ? (
              <div key={d.id} className="draft open">
                <Composer draft={d} onPosted={() => { setOpen(null); load(); }} autoFocus />
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setOpen(null); load(); }}>
                  Close
                </button>
              </div>
            ) : (
              <div key={d.id} className="draft">
                <button type="button" className="draft-main" onClick={() => setOpen(d.id)}>
                  <span className="draft-when">
                    {d.publishAt ? (
                      <>
                        <Icon d={ICONS.clock} size={14} /> Posts {new Date(d.publishAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                      </>
                    ) : (
                      <>
                        <Icon d={ICONS.draft} size={14} /> Draft · {new Date(d.updatedAt).toLocaleDateString()}
                      </>
                    )}
                  </span>
                  <span className="draft-text">{d.body.text || (d.body.media?.length ? "Photos" : "Empty")}</span>
                  {d.body.poll && <span className="faint">With a poll</span>}
                  {d.error && <span className="error">Couldn&apos;t post it: {d.error}</span>}
                </button>
                <button type="button" className="icon-btn sm" aria-label="Delete draft" onClick={() => void remove(d.id)}>
                  <Icon d={ICONS.trash} size={16} />
                </button>
              </div>
            ),
          )}
        </div>
      )}
    </Shell>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Drafts />
    </Suspense>
  );
}
