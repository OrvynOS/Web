import Link from "next/link";
import { notFound } from "next/navigation";
import { appUrl } from "@/lib/hosts";
import { apiFetch } from "@/lib/api";
import { ApiUnavailable } from "@/components/ApiUnavailable";
import { GamePlay } from "./GamePlay";
import type { GameView } from "@/lib/api-types";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  return apiFetch<{ game: GameView }>(`/api/games/${encodeURIComponent(slug)}`, { session: true });
}

export async function generateMetadata({ params }: Props) {
  const { data } = await load((await params).slug);
  if (!data) return { title: "Game" };
  const image = data.game.thumbnail ? appUrl(data.game.thumbnail) : undefined;
  return {
    title: data.game.title,
    description: data.game.description || "A game made with Orvyn Engine.",
    alternates: { canonical: appUrl(`/games/${data.game.slug}`) },
    openGraph: image ? { images: [image] } : undefined,
    twitter: image ? { card: "summary_large_image", images: [image] } : undefined,
  };
}

export default async function GamePage({ params }: Props) {
  const { status, data } = await load((await params).slug);
  if (status === 404) notFound();
  if (!data) return <ApiUnavailable what="this game" />;
  const g = data.game;
  return (
    <>
      <p className="faint" style={{ margin: "0 0 10px" }}>
        <Link className="link" href="/games">
          Games
        </Link>{" "}
        / {g.title}
      </p>
      <GamePlay game={g} />
    </>
  );
}
