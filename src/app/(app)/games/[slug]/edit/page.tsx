import { Editor } from "./Editor";

export const metadata = { title: "Edit game" };

export default async function EditGame({ params }: { params: Promise<{ slug: string }> }) {
  return <Editor slug={(await params).slug} />;
}
