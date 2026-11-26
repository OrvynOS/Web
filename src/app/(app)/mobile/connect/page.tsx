import { MobileConnect } from "./MobileConnect";

export const metadata = { title: "Sign in to Orvyn Mobile", robots: { index: false } };

export default async function MobileConnectPage({ searchParams }: { searchParams: Promise<{ challenge?: string; state?: string }> }) {
  const { challenge = "", state = "" } = await searchParams;
  return <MobileConnect challenge={challenge} state={state} />;
}
