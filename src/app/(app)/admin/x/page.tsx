import { XPostsView } from "./XPostsView";

export const metadata = { title: "X quests", robots: { index: false, follow: false } };

export default function XPostsPage() {
  return <XPostsView />;
}
