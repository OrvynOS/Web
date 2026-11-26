"use client";

/**
 * Shown when a page can't load its data, usually because the Orvyn API is down or unreachable
 * (the frontend holds no data of its own). The details are in the deployment's server logs.
 */
export default function PageError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card" style={{ maxWidth: 560, margin: "48px auto" }}>
      <h1 style={{ fontSize: 22, marginTop: 0 }}>Orvyn is temporarily unavailable</h1>
      <p className="muted">This page couldn&apos;t load its data. Try again in a moment.</p>
      <button type="button" className="btn btn-primary" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
