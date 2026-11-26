import { HireDetail } from "./HireDetail";

export const metadata = { title: "Job" };

export default async function HirePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <HireDetail id={id} />;
}
