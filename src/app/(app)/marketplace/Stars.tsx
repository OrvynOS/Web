/** A 0-5 rating as stars (rounded to the nearest whole star). */
export function Stars({ value }: { value: number }) {
  const full = Math.round(value);
  return (
    <span className="stars" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {"★★★★★".slice(0, full)}
      <span className="stars-empty">{"★★★★★".slice(full)}</span>
    </span>
  );
}
