import type { GameView } from "@/lib/api-types";

export function accessLabel(a: GameView["access"]) {
  if (a.kind === "paid") return `$${a.priceUsd}`;
  if (a.kind === "token") return "Holders";
  return "Free";
}
