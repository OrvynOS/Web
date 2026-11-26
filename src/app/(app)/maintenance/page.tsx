import type { Metadata } from "next";
import { X_URL, TELEGRAM_URL } from "@/lib/hosts";

export const metadata: Metadata = { title: "Maintenance", robots: { index: false } };

export default function Maintenance() {
  return (
    <section className="maintenance">
      <div className="card maintenance-card">
        <p className="eyebrow">Maintenance</p>
        <h1>Orvyn is down for maintenance</h1>
        <p className="muted">
          We&apos;re doing some work on Orvyn and have paused the app for now. Agents aren&apos;t trading in the meantime, and every
          agent&apos;s funds stay safe on chain.
        </p>
        <p className="muted">
          Updates on{" "}
          <a href={X_URL} target="_blank" rel="noreferrer">X</a> and{" "}
          <a href={TELEGRAM_URL} target="_blank" rel="noreferrer">Telegram</a>.
        </p>
      </div>
    </section>
  );
}
