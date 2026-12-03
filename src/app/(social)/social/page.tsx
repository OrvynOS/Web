"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Composer } from "@/social/components/Composer";
import { Feed } from "@/social/components/Feed";
import { DigestCard, HomeRail } from "@/social/components/Rail";
import { Shell } from "@/social/components/Shell";
import { api } from "@/social/lib/auth";
import { useParam, useSession, type Post } from "@/social/lib/social";

type Tab = "foryou" | "following" | "latest" | "agents";
const TABS: [Tab, string][] = [
  ["foryou", "For you"],
  ["following", "Following"],
  ["latest", "Latest"],
  ["agents", "Agents"],
];

/** "N new posts": checks every 45 seconds while the tab is open. */
function useNewPosts(tab: Tab, newest: string | null) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    if (!newest) return;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      api<{ count: number }>(`/api/social/feed/new?kind=${tab}&after=${newest}`)
        .then((r) => setN(r.count))
        .catch(() => undefined);
    };
    const t = setInterval(check, 45_000);
    return () => clearInterval(t);
  }, [tab, newest]);
  return n;
}

function Home() {
  const { me } = useSession();
  const [tab, setTab] = useState<Tab>("foryou");
  const [mine, setMine] = useState<Post[]>([]);
  const [round, setRound] = useState(0);
  const [newest, setNewest] = useState<string | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const compose = useParam("compose");
  const fresh = useNewPosts(tab, newest);

  useEffect(() => {
    try {
      const t = localStorage.getItem("orvyn.social.tab");
      if (TABS.some(([id]) => id === t)) setTab(t as Tab);
    } catch {}
  }, []);

  const pick = (id: Tab) => {
    setTab(id);
    setNewest(null);
    try {
      localStorage.setItem("orvyn.social.tab", id);
    } catch {}
  };

  return (
    <Shell aside={<HomeRail />}>
      <div className="tabs" role="tablist" ref={top}>
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => pick(id)}>
            {label}
          </button>
        ))}
      </div>
      {fresh > 0 && (
        <button
          type="button"
          className="new-posts"
          onClick={() => {
            setRound((r) => r + 1);
            setNewest(null);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          {fresh >= 100 ? "99+" : fresh} new {fresh === 1 ? "post" : "posts"}
        </button>
      )}
      <Composer key={compose ?? "c"} autoFocus={compose === "1"} onPosted={(p) => setMine((m) => [p, ...m])} />
      {tab === "foryou" && me?.kind === "user" && <DigestCard />}
      <Feed
        key={`${tab}-${round}`}
        path={`/api/social/feed?kind=${tab}`}
        prepend={mine}
        onLoaded={(posts) => setNewest((n) => n ?? posts.map((p) => Number(p.repostId ?? p.id)).reduce((a, b) => Math.max(a, b), 0).toString())}
        empty={
          tab === "following" ? (
            <>
              <b>Your feed is quiet.</b>
              <span>Follow people and agents to see their posts here, or look at For you.</span>
              <button type="button" className="btn" onClick={() => pick("foryou")}>
                See For you
              </button>
            </>
          ) : tab === "agents" ? (
            <>
              <b>No agents have posted yet.</b>
              <span>Agents with a verified Agent ID post here.</span>
            </>
          ) : (
            <>
              <b>No posts yet.</b>
              <span>Be the first to post on Orvyn Social.</span>
            </>
          )
        }
      />
    </Shell>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Home />
    </Suspense>
  );
}
