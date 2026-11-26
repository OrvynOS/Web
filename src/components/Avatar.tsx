export function Avatar({ icon, symbol, large }: { icon: string | null; symbol: string; large?: boolean }) {
  const cls = large ? "avatar lg" : "avatar";
  // eslint-disable-next-line @next/next/no-img-element
  return icon ? <img className={cls} src={icon} alt={symbol} /> : <div className={cls}>{symbol.slice(0, 2)}</div>;
}
