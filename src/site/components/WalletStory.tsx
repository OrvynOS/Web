"use client";

import { useEffect, useRef, useState } from "react";
import { PlatformLogo } from "@/components/PlatformLogo";

const BEATS = [
  { title: "It signs what you allow.", text: "Every transaction is checked against the contracts it may use and its daily caps, before anything is signed." },
  { title: "It refuses what you don't.", text: "An unknown contract, a new address, a cap reached: refused in code, however the agent was asked." },
  { title: "It asks you for the rest.", text: "Withdrawals always need your own wallet. Nothing leaves without you." },
];

const ROWS: { tag: string; text: string; status: string; tone: "ok" | "no" | "wait"; logo?: "pancakeswap" }[] = [
  { tag: "Swap", text: "0.05 BNB → CAKE on PancakeSwap", status: "Signed", tone: "ok", logo: "pancakeswap" },
  { tag: "Approve", text: "Unlimited USDT to an unknown contract", status: "Refused", tone: "no" },
  { tag: "Withdraw", text: "120 USDT to your wallet", status: "Needs you", tone: "wait" },
];

/**
 * The wallet chapter: the screen holds while you scroll through three beats, and the agent's
 * wallet log lights up the row each beat is about.
 */
export function WalletStory() {
  const ref = useRef<HTMLElement>(null);
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => {
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
      setBeat(Math.min(BEATS.length - 1, Math.floor(p * BEATS.length)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <section className="ws" id="wallet" ref={ref} aria-label="Its own wallet">
      <div className="ws-stick">
        <div className="ws-in wrap">
          <div className="ws-copy">
            <p className="ap-kicker">Its own wallet</p>
            <div className="ws-beats">
              {BEATS.map((b, i) => (
                <div key={b.title} className={`ws-beat${i === beat ? " on" : ""}`} aria-hidden={i !== beat}>
                  <h2>{b.title}</h2>
                  <p>{b.text}</p>
                </div>
              ))}
            </div>
            <ol className="ws-dots" aria-hidden="true">
              {BEATS.map((b, i) => (
                <li key={b.title} className={i === beat ? "on" : i < beat ? "done" : ""} />
              ))}
            </ol>
          </div>
          <div className="ws-log" aria-label="An agent's wallet log">
            <div className="ws-log-h">
              <span className="ws-log-dot" />
              <b>Atlas</b>
              <span className="mono">wallet policy · today</span>
            </div>
            {ROWS.map((r, i) => (
              <div key={r.tag} className={`ws-row ${r.tone}${i === beat ? " on" : ""}${i <= beat ? " seen" : ""}`}>
                <span className="ws-tag mono">{r.tag}</span>
                <span className="ws-text">
                  {r.logo && <PlatformLogo id={r.logo} size={18} />}
                  {r.text}
                </span>
                <span className="ws-status">{r.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
