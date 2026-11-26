import { PROVIDER_MARKS } from "@/lib/providerMarks";
import { LogoMark } from "./Logo";

/** An AI provider's mark (square), or nothing for an unknown provider id. */
export function ProviderLogo({ id, size = 18 }: { id: string; size?: number }) {
  if (id === "orvyn") return <LogoMark size={size} />;
  const mark = PROVIDER_MARKS[id];
  if (!mark) return null;
  return (
    <svg
      viewBox={mark.viewBox}
      width={size}
      height={size}
      aria-hidden="true"
      style={{ display: "block", flex: "none" }}
      dangerouslySetInnerHTML={{ __html: mark.svg }}
    />
  );
}
