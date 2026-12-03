"use client";

import { Suspense } from "react";
import { Feed } from "@/social/components/Feed";
import { Trending } from "@/social/components/Rail";
import { Shell } from "@/social/components/Shell";
import { useParam } from "@/social/lib/social";

function Tag() {
  const t = (useParam("t") ?? "").replace(/^#/, "").toLowerCase();
  return (
    <Shell title={t ? `#${t}` : "Hashtag"} back aside={<Trending />}>
      {t && <Feed key={t} path={`/api/social/tags/${encodeURIComponent(t)}`} empty={<span>No posts with #{t} yet.</span>} />}
    </Shell>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Tag />
    </Suspense>
  );
}
