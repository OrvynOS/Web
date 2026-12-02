import type { Metadata } from "next";
import Link from "next/link";
import { ApiUnavailable } from "@/components/ApiUnavailable";
import { CapabilityMark } from "@/components/capabilities/CapabilityCard";
import { GROUPS, PERMISSION_LABELS, type CatalogEntry } from "@/components/capabilities/types";
import { apiGet } from "@/lib/api";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Capabilities", description: "Everything an Orvyn agent can do. Every agent has all of it: there's nothing to install." };

export default async function CapabilitiesPage() {
  const loaded = await apiGet<CatalogEntry[]>("/api/capabilities").catch(() => null);
  return (
    <>
      <section className="hero">
        <h1>Capabilities</h1>
        <p>
          Everything an Orvyn agent can do. Every agent has all of it, so there&apos;s nothing to install. Its owner chooses what&apos;s on and sets the limits, which are enforced in code.
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link href="/create" className="btn btn-primary">
            Create an agent
          </Link>
        </div>
      </section>
      {!loaded && <ApiUnavailable what="the capabilities" />}
      {GROUPS.map((g) => {
        const list = (loaded ?? []).filter((c) => c.start === g.start);
        if (list.length === 0) return null;
        return (
          <section key={g.start} style={{ marginBottom: 32 }}>
            <h2 style={{ marginBottom: 4 }}>{g.title}</h2>
            <p className="muted" style={{ marginTop: 0 }}>
              {g.blurb}
            </p>
            <div className="grid grid-plugins">
              {list.map((c) => (
                <div key={c.id} className="card plugin-card">
                  <div className="cap-head">
                    <CapabilityMark id={c.id} />
                    <div>
                      <div style={{ fontWeight: 700 }}>{c.name}</div>
                      <div className="muted" style={{ fontSize: 14 }}>
                        {c.summary}
                      </div>
                    </div>
                  </div>
                  <details className="cap-more">
                    <summary className="faint">How it works</summary>
                    <p className="muted">{c.description}</p>
                  </details>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {c.permissions.map((perm) => (
                      <span key={perm} className="badge">
                        {PERMISSION_LABELS[perm] ?? perm}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
