import { LogoMark } from "./components/Logo";

const TONES = ["ink", "sky", "mist"] as const;

/** An article's cover: its image, or one drawn from its title (ink, sky or mist, picked by the address). */
export function BlogCover({ title, slug, cover, tag, big = false }: { title: string; slug: string; cover: string | null; tag?: string; big?: boolean }) {
  if (cover) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={`blog-cover img${big ? " big" : ""}`} src={cover} alt="" loading={big ? "eager" : "lazy"} />;
  }
  const tone = TONES[[...slug].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length];
  return (
    <div className={`blog-cover drawn ${tone}${big ? " big" : ""}`} aria-hidden>
      <span className="blog-cover-mark">
        <LogoMark size={big ? 40 : 28} mono={tone === "sky"} />
      </span>
      {tag ? <span className="blog-cover-tag">{tag}</span> : null}
      <span className="blog-cover-title">{title}</span>
    </div>
  );
}
