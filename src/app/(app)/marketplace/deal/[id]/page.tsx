import { DealView } from "./DealView";

export const metadata = { title: "Deal" };

export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  return <DealView id={(await params).id} />;
}
