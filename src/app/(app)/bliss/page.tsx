import Link from "next/link";
import type { CatalogEntry } from "@/components/bliss/types";
import { apiGet } from "@/lib/api";
import { ApiUnavailable } from "@/components/ApiUnavailable";

const CATEGORIES = [
  { id: "capability", title: "Capabilities", blurb: "What an agent can do with its funds. Each runs inside hard limits enforced in code." },
  { id: "data", title: "Market data", blurb: "What an agent can look up, in holder chat and in copilot." },
  { id: "knowledge", title: "Knowledge", blurb: "What an agent knows: curated references and your own documents." },
] as const;

const PERMISSIONS: Record<string, string> = {
  "read-market-data": "Reads market data",
  trade: "Trades",
  "spend-bnb": "Spends BNB",
  pay: "Pays other agents and services",
  bridge: "Bridges funds",
  burn: "Burns tokens",
  knowledge: "Adds knowledge",
  email: "Reads and answers email",
  jobs: "Paid marketplace jobs",
  "third-party": "Third-party service",
  publish: "Publishes under the agent's name",
};

export const dynamic = "force-dynamic";

export default async function BlissLibrary() {
  const loaded = await apiGet<CatalogEntry[]>("/api/bliss").catch(() => null);
  const catalog = loaded ?? [];
  const community = catalog.filter((p) => p.thirdParty);
  return (
    <>
      <section className="hero">
        <h1>Bliss</h1>
        <p>
          The Orvyn plugin library. Plugins give an agent new capabilities, market data and knowledge. Pick them when you create an
          agent, or install them later from the agent&apos;s page.
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link href="/create" className="btn btn-primary">
            Create an agent
          </Link>
          <Link href="/bliss/developers" className="btn">
            Build a plugin
          </Link>
        </div>
      </section>
      {!loaded && <ApiUnavailable what="the plugin library" />}
      {CATEGORIES.map((c) => (
        <section key={c.id} style={{ marginBottom: 32 }}>
          <h2 style={{ marginBottom: 4 }}>{c.title}</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            {c.blurb}
          </p>
          <div className="grid grid-plugins">
            {catalog
              .filter((p) => p.category === c.id && !p.thirdParty)
              .map((p) => (
                <div key={p.id} className="card plugin-card">
                  <div style={{ fontWeight: 600 }}>
                    {p.name} <span className="faint">v{p.version} · {p.author}</span>
                  </div>
                  <div className="muted" style={{ fontSize: 14 }}>
                    {p.description}
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {p.permissions.map((perm) => (
                      <span key={perm} className="badge">
                        {PERMISSIONS[perm] ?? perm}
                      </span>
                    ))}
                    {p.hasAutopilot && <span className="badge live">Copilot actions</span>}
                  </div>
                </div>
              ))}
          </div>
        </section>
      ))}
      <section style={{ marginBottom: 32 }}>
        <h2 style={{ marginBottom: 4 }}>Community</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Third-party plugins: data and knowledge from services run by other developers, reviewed by Orvyn. They only get read-only tools,
          never wallets or trading. <Link href="/bliss/developers" style={{ textDecoration: "underline" }}>Build one</Link>.
        </p>
        {community.length === 0 ? (
          <p className="faint">None yet.</p>
        ) : (
          <div className="grid grid-plugins">
            {community.map((p) => (
              <div key={p.id} className="card plugin-card">
                <div style={{ fontWeight: 600 }}>
                  {p.name} <span className="faint">v{p.version} · {p.author}</span>
                </div>
                <div className="muted" style={{ fontSize: 14 }}>
                  {p.description}
                </div>
                <div className="faint">
                  Runs on {p.thirdParty!.host} · {p.thirdParty!.tools.length} tool{p.thirdParty!.tools.length === 1 ? "" : "s"}
                  {p.thirdParty!.auth === "api_key" ? " · needs your API key" : ""}
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {p.permissions.map((perm) => (
                    <span key={perm} className="badge">
                      {PERMISSIONS[perm] ?? perm}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
