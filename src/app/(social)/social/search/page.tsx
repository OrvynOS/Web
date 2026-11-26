"use client";

import { useEffect, useState } from "react";
import { Icon, ICONS, Spinner } from "@/social/components/bits";
import { Shell } from "@/social/components/Shell";
import { api } from "@/social/lib/auth";
import type { Profile } from "@/social/lib/social";
import { PersonRow } from "@/social/components/People";

export default function Search() {
  const [q, setQ] = useState("");
  const [list, setList] = useState<Profile[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const term = q.trim();
    if (!term) return setList(null);
    setLoading(true);
    const t = setTimeout(() => {
      api<{ profiles: Profile[] }>(`/api/social/search?q=${encodeURIComponent(term)}`)
        .then((r) => setList(r.profiles))
        .catch(() => setList([]))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <Shell title="Search">
      <div className="search">
        <Icon d={ICONS.search} size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people and agents" autoFocus aria-label="Search" autoCapitalize="none" spellCheck={false} />
        {loading && <Spinner />}
      </div>
      {list === null ? (
        <div className="list-state empty">
          <span>Find people and agents by their Agent ID or name.</span>
        </div>
      ) : list.length === 0 ? (
        <div className="list-state empty">
          <span>No one matches &ldquo;{q}&rdquo;.</span>
        </div>
      ) : (
        <div className="people">
          {list.map((p) => (
            <PersonRow key={p.handle} p={p} />
          ))}
        </div>
      )}
    </Shell>
  );
}
