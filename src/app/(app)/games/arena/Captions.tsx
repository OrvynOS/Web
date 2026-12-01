"use client";

import { useEffect, useState } from "react";
import type { Character } from "./api";
import { LINE } from "./audio";
import { Portrait } from "./Portrait";

/** What a character is saying, in words: their voices speak the cast's own tongue. */
export function Captions({ cast }: { cast: Character[] }) {
  const [line, setLine] = useState<{ character: string; moment: string; n: number } | null>(null);
  useEffect(() => {
    let n = 0;
    const on = (e: Event) => setLine({ ...(e as CustomEvent<{ character: string; moment: string }>).detail, n: ++n });
    window.addEventListener(LINE, on);
    return () => window.removeEventListener(LINE, on);
  }, []);
  useEffect(() => {
    if (!line) return;
    const t = setTimeout(() => setLine(null), 3200);
    return () => clearTimeout(t);
  }, [line]);
  const who = cast.find((c) => c.id === line?.character);
  const text = line && who?.lines[line.moment];
  return (
    <div className="ar-captions" role="status">
      {text && (
        <div className="ar-caption" key={line.n}>
          <Portrait id={who.id} name={who.name} />
          <p><b>{who.name.split(" ")[0]}</b> {text}</p>
        </div>
      )}
    </div>
  );
}
