import { redirect } from "next/navigation";

// The app's home is the agent directory (the landing, orvyn.cash, is the (site) pages).
export default function Home() {
  redirect("/agents");
}
