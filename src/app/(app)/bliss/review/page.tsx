import type { Metadata } from "next";
import { Review } from "./Review";

export const metadata: Metadata = { title: "Plugin review", robots: { index: false } };

export default function ReviewPage() {
  return <Review />;
}
