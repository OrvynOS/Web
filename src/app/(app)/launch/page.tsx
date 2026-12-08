import { redirect } from "next/navigation";

// Tokens launch from an agent's page (four.meme, Flap or Orvyn), not from a page of their own.
export default function LaunchPage() {
  redirect("/agents");
}
