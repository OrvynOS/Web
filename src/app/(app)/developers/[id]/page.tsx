import { Suspense } from "react";
import { AppView } from "./AppView";

export const metadata = { title: "App · Developers" };

export default async function DeveloperAppPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <AppView id={id} />
    </Suspense>
  );
}
