"use client";

import type { CardDef } from "../arena/api";
import { CardArt } from "../arena/Portrait";

const KW_TIP: Record<string, string> = {
  swift: "Swift: can attack the turn it's played.",
  guard: "Guard: enemies must attack it first.",
  pierce: "Pierce: extra damage goes through to the leader.",
  shield: "Shield: ignores the first damage it takes.",
  drain: "Drain: damage it deals heals your leader.",
  twin: "Twin: attacks twice a turn.",
  stealth: "Stealth: can't be attacked or targeted until it attacks.",
};

export function keywordTip(k: string) {
  return KW_TIP[k] ?? k;
}

/** A card in the hand, the deck builder or the collection. */
export function Card({ card, playable, dim, selected, onClick, small, count }: { card: CardDef; playable?: boolean; dim?: boolean; selected?: boolean; onClick?: () => void; small?: boolean; count?: number }) {
  return (
    <button
      type="button"
      className={`kz-card house-${card.house}${playable ? " playable" : ""}${dim ? " dim" : ""}${selected ? " selected" : ""}${small ? " small" : ""} rarity-${card.rarity}`}
      onClick={onClick}
      title={[card.name, card.text, ...card.keywords.map(keywordTip)].filter(Boolean).join("\n")}
    >
      <span className="kz-cost" aria-label={`Costs ${card.cost} Bond`}>{card.cost}</span>
      <span className="kz-card-art"><CardArt id={card.id} name={card.name} /></span>
      <span className="kz-name">{card.name}</span>
      <span className="kz-gem" aria-hidden />
      <span className="kz-text">
        {card.keywords.length > 0 && <b>{card.keywords.map((k) => k[0].toUpperCase() + k.slice(1)).join(" · ")}</b>}
        {card.text}
      </span>
      {card.kind === "unit" ? (
        <span className="kz-stats">
          <i className="kz-atk">{card.atk}</i>
          <i className="kz-hp">{card.hp}</i>
        </span>
      ) : (
        <span className="kz-kind">Art</span>
      )}
      {count != null && <span className="kz-count">×{count}</span>}
    </button>
  );
}

export function CardBack() {
  return <span className="kz-back" aria-hidden />;
}
