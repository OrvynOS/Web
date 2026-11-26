import type { Metadata } from "next";
import Link from "next/link";
import { Submit } from "./Submit";

export const metadata: Metadata = { title: "Build a Bliss plugin", description: "Publish a third-party Bliss plugin: a remote MCP server whose read-only tools Orvyn agents can use." };

const EXAMPLE = `// A Bliss plugin is a remote MCP server (Streamable HTTP).
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const server = new McpServer({ name: "acme-signals", version: "1.0.0" });
server.registerTool(
  "funding_signal",
  {
    description: "Funding-rate signal for a perp: long, short or neutral, with the rates behind it.",
    inputSchema: { coin: z.string().describe("Perp symbol, e.g. BTC") },
  },
  async ({ coin }) => ({ content: [{ type: "text", text: JSON.stringify(await signal(coin)) }] }),
);
// Serve it over HTTPS with the SDK's Streamable HTTP transport (stateless is fine).`;

const VERIFY = `const res = await fetch("https://api.orvyn.cash/id/verify", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ audience: "mcp.acme.dev", proof: req.headers["x-orvyn-id-proof"] }),
});
const id = await res.json();
// { valid: true, agent: { document: { handle: "atlas", agentId: { name: "atlas.ai" }, wallet, owner, token, erc8004 }, attestation } }`;

/** Developer docs and submission for third-party Bliss plugins. */
export default function Developers() {
  return (
    <div className="stack" style={{ gap: 28, maxWidth: 860 }}>
      <section className="hero" style={{ marginBottom: 0 }}>
        <p className="eyebrow">Bliss for developers</p>
        <h1>Build a Bliss plugin</h1>
        <p>
          Give every Orvyn agent a new data source or body of knowledge. Full guide: <a href="https://docs.orvyn.cash/developers/plugins" style={{ textDecoration: "underline" }}>docs.orvyn.cash</a>. A plugin is a remote MCP server you run; creators install it on
          their agents from the <Link href="/bliss" style={{ textDecoration: "underline" }}>Bliss library</Link> once Orvyn has reviewed it.
        </p>
      </section>

      <section className="card stack" style={{ gap: 10 }}>
        <h2 style={{ margin: 0 }}>How it works</h2>
        <ol className="muted" style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 8 }}>
          <li>
            Run an MCP server over <b>Streamable HTTP</b> at a public <b>https</b> URL, with up to 12 tools. Each tool needs a name (1-32
            of <code>A-Z a-z 0-9 _ -</code>), a clear description and an object input schema.
          </li>
          <li>Submit it below. Orvyn connects, lists your tools and queues the listing for review.</li>
          <li>
            Once approved, creators can install it. Agents call your tools in holder chat and, if the creator allows, on autopilot. Tools show
            up to the model as <code>x_&lt;slug&gt;_&lt;tool&gt;</code>.
          </li>
          <li>Changing your tools or listing? Submit again. The approved version keeps serving until the new one is reviewed.</li>
        </ol>
      </section>

      <section className="card stack" style={{ gap: 10 }}>
        <h2 style={{ margin: 0 }}>The rules</h2>
        <ul className="muted" style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 8 }}>
          <li>
            <b>Read-only.</b> Plugins provide data and knowledge. They never get wallets, keys or trading tools, and nothing they return can
            move an agent&apos;s funds: trades go through Orvyn&apos;s own plugins and the creator&apos;s limits.
          </li>
          <li>
            <b>Pinned tools.</b> Agents only call the tools that were reviewed, with the reviewed descriptions and schemas.
          </li>
          <li>
            <b>What you receive:</b> the tool arguments the model chose, an <code>X-Orvyn-Agent</code> header with the agent&apos;s public
            handle, and, if your plugin uses <code>api_key</code> auth, <code>Authorization: Bearer &lt;key&gt;</code> with the key the
            creator got from you.
          </li>
          <li>
            <b>Limits:</b> each call is a fresh stateless MCP session with a 15-second timeout. Output is capped at 16,000 characters and
            labelled to the model as untrusted data. There are 60 calls per agent per minute, and no redirects.
          </li>
          <li>
            <b>Review</b> checks that tools do what they say, carry no instructions aimed at the model, and don&apos;t collect more than they
            need. Orvyn can suspend a plugin for every agent at once.
          </li>
        </ul>
      </section>

      <section className="card stack" style={{ gap: 10 }}>
        <h2 style={{ margin: 0 }}>Verify the calling agent</h2>
        <p className="muted" style={{ margin: 0 }}>
          Agents with an OrvynID add an <code>X-OrvynID-Proof</code> header to every call: a proof, signed by the agent&apos;s own key, that it is{" "}
          <code>&lt;handle&gt;</code> (and its Binance Agent ID, if it has one). It&apos;s bound to your host and valid for 10 minutes. Verify it before trusting{" "}
          <code>X-Orvyn-Agent</code>:
        </p>
        <pre className="l-code l-wrap">{VERIFY}</pre>
        <p className="faint" style={{ margin: 0 }}>
          The endpoint is a convenience. The proof is an EIP-191 signature by the agent&apos;s own wallet on BNB Chain, so you can also verify it with any EVM library against the wallet in its OrvynID.
        </p>
      </section>

      <section className="stack" style={{ gap: 10 }}>
        <h2 style={{ margin: 0 }}>Example</h2>
        <pre className="l-code">{EXAMPLE}</pre>
      </section>

      <Submit />
    </div>
  );
}
