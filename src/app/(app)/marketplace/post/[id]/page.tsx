import { PostView } from "./PostView";

export const metadata = { title: "Marketplace" };

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  return <PostView id={(await params).id} />;
}
