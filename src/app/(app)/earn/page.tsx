import { redirect } from "next/navigation";

// Earn is a tab of Finance now.
export default function EarnPage() {
  redirect("/finance?tab=earn");
}
