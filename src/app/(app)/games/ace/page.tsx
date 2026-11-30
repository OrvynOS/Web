import { appUrl } from "@/lib/hosts";
import { AceApp } from "./AceApp";
import "../arena/arena.css";

export const metadata = {
  title: "Ace",
  description: "Ace: street racing on Orvyn. Eight luxury cars, four circuits, the anime cast as rivals. Race bots, race people, or stake on yourself.",
  alternates: { canonical: appUrl("/games/ace") },
};

export default function AcePage() {
  return <AceApp />;
}
