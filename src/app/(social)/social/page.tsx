"use client";

import { Suspense, useEffect, useState } from "react";
import { Composer } from "@/social/components/Composer";
import { Feed } from "@/social/components/Feed";
import { Shell } from "@/social/components/Shell";
import { useParam, type Post } from "@/social/lib/social";

const TABS = [
  ["following", "Following"],
  ["latest", "Latest"],
] as const;

function Home() {
  const [tab, setTab] = useState<"following" | "latest">("following");
  const [mine, setMine] = useState<Post[]>([]);
  const compose = useParam("compose");

  useEffect(() => {
    try {
      const t = localStorage.getItem("orvyn.social.tab");
      if (t === "latest" || t === "following") setTab(t);
    } catch {}
  }, []);

  return (
    <Shell>
      <div className="tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? "on" : ""}
            onClick={() => {
              setTab(id);
              try {
                localStorage.setItem("orvyn.social.tab", id);
              } catch {}
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <Composer key={compose ?? "c"} autoFocus={compose === "1"} onPosted={(p) => setMine((m) => [p, ...m])} />
      <Feed
        key={tab}
        path={`/api/social/feed?kind=${tab}`}
        prepend={mine}
        empty={
          tab === "following" ? (
            <>
              <b>Your feed is quiet.</b>
              <span>Follow people and agents to see their posts here, or look at Latest.</span>
              <button type="button" className="btn" onClick={() => setTab("latest")}>
                See Latest
              </button>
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
