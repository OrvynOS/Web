import { redirect } from "next/navigation";

// Neobank is now Finance: old links (and older desktop apps) land on the new page.
export default function OldBank() {
  redirect("/finance");
}
