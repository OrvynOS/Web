"use client";

import { Art } from "../arena/Portrait";
import type { TcgCardDef } from "../arena/api";

/** A card face. It's a button when it can be pressed, otherwise just a picture of a card. */
export function TcgCard({ card, onClick, selected, dim, note, label }: { card: TcgCardDef; onClick?: () => void; selected?: boolean; dim?: boolean; note?: string; label?: string }) {
  const face = (
    <>
      <span className="tc-cost" aria-hidden>{card.cost}</span>
      <Art src={`/arena/tcg/${card.id}.webp`} alt="" label={card.name} className="tc-art" />
      <span className="tc-body">
        <b>{card.name}</b>
        <small className={`tc-rarity ${card.rarity}`}>{card.rarity} {card.kind}</small>
        <span className="tc-text">{card.text || (card.kind === "drone" ? "Can move one node a turn." : "")}</span>
      </span>
      {card.kind !== "protocol" && <span className="tc-power" aria-hidden>{card.power}</span>}
      {note && <span className="tc-note">{note}</span>}
    </>
  );
  const cls = `tc-card ${card.kind}${selected ? " selected" : ""}${dim ? " dim" : ""}`;
  const text = `${card.name}, costs ${card.cost}${card.kind === "protocol" ? "" : `, ${card.power} power`}. ${card.text}${label ? ` ${label}` : ""}`;
  return onClick ? (
    <button type="button" className={cls} onClick={onClick} aria-pressed={selected} aria-label={text}>{face}</button>
  ) : (
    <div className={cls} role="img" aria-label={text}>{face}</div>
  );
}
