"use client";

import { useEffect, useState } from "react";
import { LogoMark, Spinner } from "@/social/components/bits";
import { completeSignIn, signIn } from "@/social/lib/auth";

/** Back from Sign in with Orvyn: swap the code for tokens, then go where the person was. */
export default function Callback() {
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    completeSignIn()
      .then((to) => window.location.replace(to))
      .catch((e: Error) => setError(e.message));
  }, []);
  return (
    <main className="gate center">
      <LogoMark size={34} />
      {error ? (
        <>
          <h1>Sign-in didn&apos;t finish.</h1>
          <p className="gate-lede">{error}</p>
          <button type="button" className="btn btn-primary" onClick={() => signIn("/")}>
            Try again
          </button>
        </>
      ) : (
        <>
          <Spinner />
          <p className="faint">Signing you in…</p>
        </>
      )}
    </main>
  );
}
