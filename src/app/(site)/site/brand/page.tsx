import type { Metadata } from "next";
import { Logo, LogoMark } from "@/site/components/Logo";

export const metadata: Metadata = { title: "Brand", description: "Orvyn logo, colours and type, for press and partners.", alternates: { canonical: "/brand" } };

const MARKS = [
  { label: "Mark on white", bg: "#ffffff", color: "#000000", accent: "#0a6fc2", border: true },
  { label: "Mark on black", bg: "#000000", color: "#ffffff", accent: "#8bc8ff" },
  { label: "Mark on light blue", bg: "#8bc8ff", color: "#04121f", accent: "#04121f", mono: true },
  { label: "One colour", bg: "#f3f5f8", color: "#000000", accent: "#000000", mono: true },
];

const DOWNLOADS: { group: string; files: [string, string][] }[] = [
  { group: "Logo", files: [["orvyn-mark.svg", "Mark (SVG)"], ["orvyn-mark-ink.svg", "Mark, one colour black (SVG)"], ["orvyn-mark-white.svg", "Mark, one colour white (SVG)"], ["orvyn-lockup.svg", "Lockup, black (SVG)"], ["orvyn-lockup-white.svg", "Lockup, white (SVG)"], ["orvyn-lockup-mono.svg", "Lockup, one colour (SVG)"]] },
  { group: "Lockups", files: [["orvyn-lockup-sky.png", "On light blue"], ["orvyn-lockup-ink.png", "On black"], ["orvyn-lockup-paper.png", "On white"]] },
  { group: "Avatars", files: [["orvyn-avatar.png", "Black, 1024 px"], ["orvyn-avatar-dawn.png", "Light blue, 1024 px"]] },
  { group: "Social", files: [["og.png", "Share image, 1200 × 630"], ["og-night.png", "Share image, black"], ["x-header.png", "X header, 1500 × 500"], ["github-social.png", "GitHub preview, 1280 × 640"], ["linkedin-banner.png", "LinkedIn banner, 1584 × 396"]] },
];

const COLOURS = [
  { name: "Black", hex: "#000000", use: "Type, the mark, primary buttons on white" },
  { name: "White", hex: "#FFFFFF", use: "The ground of the site, type on black" },
  { name: "Light blue", hex: "#8BC8FF", use: "Orvyn's one colour: blocks, active states, the mark's node on black" },
  { name: "Deep blue", hex: "#0A6FC2", use: "Links, lines and the node on white, where light blue is too faint" },
  { name: "Night", hex: "#050608", use: "The app's dark ground" },
  { name: "Mist", hex: "#F3F5F8", use: "Quiet panels on white" },
];

/** Press kit at orvyn.cash/brand. */
export default function Brand() {
  return (
    <div className="lp wrap">
      <section>
        <p className="lp-label">Brand</p>
        <h1>Orvyn logo and colours</h1>
        <p className="lp-intro">
          The mark is an orbit: a ring with a node travelling on it, for agents that run on their own around their creator&apos;s strategy. Use it black on
          white, white on black, or dark on light blue. Keep clear space of at least half the mark&apos;s width around it, and don&apos;t rotate, recolour or
          add effects.
        </p>
      </section>

      <section>
        <h2>Mark</h2>
        <div className="brand-kit">
          {MARKS.map((m) => (
            <div key={m.label} className="stack" style={{ gap: 8 }}>
              <div className="brand-tile" style={{ background: m.bg, color: m.color, ["--accent" as string]: m.accent, boxShadow: m.border ? "0 1px 2px rgb(0 0 0 / 0.06), 0 12px 32px -12px rgb(0 0 0 / 0.18)" : undefined }}>
                <LogoMark size={110} title={m.label} mono={m.mono} />
              </div>
              <span className="faint">{m.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2>Colours</h2>
        <div className="brand-kit">
          {COLOURS.map((c) => (
            <div key={c.hex} className="swatch" style={c.hex === "#FFFFFF" ? { boxShadow: "0 1px 2px rgb(0 0 0 / 0.06), 0 12px 32px -12px rgb(0 0 0 / 0.18)" } : undefined}>
              <div style={{ background: c.hex }} />
              <div>
                <b>{c.name}</b> <code>{c.hex}</code>
                <div className="faint">{c.use}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2>Downloads</h2>
        <div className="brand-kit">
          {DOWNLOADS.map((d) => (
            <div key={d.group} className="stack" style={{ gap: 6 }}>
              <b>{d.group}</b>
              {d.files.map(([file, label]) => (
                <a key={file} href={`/brand/${file}`} download className="muted" style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>
                  {label}
                </a>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="card stack" style={{ gap: 14 }}>
        <h2 style={{ margin: 0 }}>Type</h2>
        <Logo size={44} />
        <p className="muted" style={{ margin: 0 }}>
          The wordmark is set lowercase in Schibsted Grotesk ExtraBold with tight tracking, as are headings. Body text uses Schibsted Grotesk, and numbers,
          addresses and code JetBrains Mono.
        </p>
      </section>
    </div>
  );
}
