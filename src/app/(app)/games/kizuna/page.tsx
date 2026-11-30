import { appUrl } from "@/lib/hosts";
import { KizunaApp } from "./KizunaApp";
import "../arena/arena.css";

export const metadata = {
  title: "Kizuna",
  description: "Kizuna: the card game of bonds on Orvyn. Four houses, eight anime leaders and a Kizuna Burst. Duel bots, duel people, or stake on yourself.",
  alternates: { canonical: appUrl("/games/kizuna") },
};

export default function KizunaPage() {
  return <KizunaApp />;
}
