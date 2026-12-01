import { appUrl } from "@/lib/hosts";
import { TcgApp } from "./TcgApp";
import "../arena/arena.css";
import "./tcg.css";

export const metadata = {
  title: "Orvyn TCG",
  description: "Orvyn TCG: send agents, drones and protocols to take the Grid. Battle players, duel friends, and build your collection.",
  alternates: { canonical: appUrl("/games/tcg") },
};

export default function TcgPage() {
  return <TcgApp />;
}
