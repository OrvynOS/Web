"use client";

import { useReducer, useState } from "react";
import { OrvynCard3D } from "@/components/OrvynCard3D";
import type { Finish } from "@/components/three/card";
import { ASSETS, CURRENCIES, KINDS, LIMITS, MATCH, PURCHASES, SHARES, asset, demoStart, demoStep, dollars, money, payments, quote, total, type Kind, type Who } from "./demo";

const FINISHES: { id: Finish; name: string }[] = [{ id: "black", name: "Black" }, { id: "white", name: "White" }, { id: "sky", name: "Light blue" }];

/** A row of options where one is chosen. */
function Choice<V extends string | number | boolean>({ label, value, options, onChange }: { label: string; value: V; options: { value: V; label: string }[]; onChange: (v: V) => void }) {
  return (
    <div className="pv-choice">
      <span>{label}</span>
      <div role="group" aria-label={label}>
        {options.map((o) => <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>)}
      </div>
    </div>
  );
}

/**
 * The Orvyn Card and multi-currency account, before they open: try both with the same sample money.
 * Nothing here touches the person's own money, and neither product can be opened yet.
 */
export function Preview() {
  const [demo, step] = useReducer(demoStep, demoStart);
  const [who, setWho] = useState<Who>("you");
  const [currency, setCurrency] = useState("EUR");
  const [finishes, setFinishes] = useState<Record<Who, Finish>>({ you: "black", agent: "sky" });
  const [back, setBack] = useState(false);
  const [taps, setTaps] = useState(0);
  const card = demo.cards[who];
  const kind: Kind = card.from === MATCH ? "cash" : asset(card.from).kind;
  const last = demo.log[0];
  const pay = (id: string) => step({ type: "from", who, id });

  return (
    <section className="pv" aria-labelledby="pv-title">
      <div className="card pv-head">
        <div>
          <div className="mk-top"><h2 id="pv-title">Card and multi-currency account</h2><span className="chip">Coming soon</span></div>
          <p className="muted">Try them with sample money and prices. Nothing here uses your own money, and the details could change before launch.</p>
        </div>
        <div className="pv-total"><span>Sample total</span><b>{dollars(total(demo))}</b></div>
        <dl className="pv-kinds">
          {KINDS.map((k) => <div key={k.id}><dt>{k.name}</dt><dd>{dollars(total(demo, k.id))}</dd></div>)}
        </dl>
      </div>

      <div className="pv-grid">
        <section className="card pv-product" aria-label="Orvyn Card preview">
          <div className="pv-stage">
            <OrvynCard3D finish={finishes[who]} name={who === "you" ? "Your name" : "Your agent"} frozen={card.frozen} back={back} taps={taps} />
            <div className="pv-finishes" role="group" aria-label="Finish">
              {FINISHES.map((f) => <button key={f.id} type="button" className={`pv-dot oc-${f.id}`} aria-label={f.name} title={f.name} aria-pressed={finishes[who] === f.id} onClick={() => setFinishes((all) => ({ ...all, [who]: f.id }))} />)}
            </div>
            {card.frozen && <span className="chip pv-frozen">Frozen</span>}
          </div>
          <div>
            <h3>Orvyn Card</h3>
            <p className="muted">Spend from your currencies, stablecoins, crypto or stocks. Your agents get their own cards, each with a limit and a budget.</p>
          </div>
          <Choice label="Card" value={who} options={[{ value: "you", label: "Yours" }, { value: "agent", label: "Your agent's" }]} onChange={(w: Who) => setWho(w)} />
          <div className="pv-from">
            <Choice label="Pay from" value={kind} options={KINDS.map((k) => ({ value: k.id, label: k.name }))} onChange={(k: Kind) => pay(k === "cash" ? MATCH : ASSETS.find((a) => a.kind === k)!.id)} />
            <select aria-label={`Which of your ${KINDS.find((k) => k.id === kind)!.name.toLowerCase()}`} value={card.from} onChange={(e) => pay(e.target.value)}>
              {kind === "cash" && <option value={MATCH}>Match the purchase&apos;s currency</option>}
              {ASSETS.filter((a) => a.kind === kind).map((a) => <option key={a.id} value={a.id}>{a.name} ({a.kind === "stock" ? dollars(total({ ...demo, held: { ...Object.fromEntries(ASSETS.map((x) => [x.id, 0])), [a.id]: demo.held[a.id] } })) : money(a.id, demo.held[a.id])})</option>)}
            </select>
            {(kind === "crypto" || kind === "stock") && <p className="faint">Just enough is sold each time you pay. Prices go up and down, and selling can mean you owe tax.</p>}
          </div>
          <Choice label="Limit per purchase" value={card.limit} options={LIMITS[who].map((c) => ({ value: c, label: dollars(c) }))} onChange={(cents) => step({ type: "limit", who, cents })} />
          <div className="pv-try">
            <span>Try a purchase{who === "agent" && ` (${dollars(demo.budget)} left in its budget)`}</span>
            <div>
              {PURCHASES[who].map((item) => (
                <button
                  key={item.name}
                  type="button"
                  className="btn"
                  onClick={() => {
                    if (!quote(demo, who, item).why) setTaps((n) => n + 1);
                    step({ type: "buy", who, item });
                  }}
                >
                  {item.name} <span>{money(item.currency, item.amount)}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="pv-foot">
            <button type="button" className="btn btn-sm" onClick={() => step({ type: "freeze", who })}>{card.frozen ? "Unfreeze" : "Freeze"}</button>
            <button type="button" className="btn btn-sm" onClick={() => setBack((v) => !v)}>{back ? "Show the front" : "Show the back"}</button>
            <button type="button" className="btn btn-sm pv-open" disabled>Get a card</button>
          </div>
        </section>

        <div className="pv-side">
          <section className="card pv-product" aria-label="Multi-currency account preview">
            <div className="pv-account">
              <div className="pv-acct-top"><span>{asset(currency).name}</span><b>{money(currency, demo.held[currency])}</b></div>
              <dl>
                <div><dt>Account holder</dt><dd>Your name</dd></div>
                <div><dt>Account number</dt><dd>•••• 0000</dd></div>
                <div><dt>Bank code</dt><dd>••• 000</dd></div>
              </dl>
              <p>Sample details. Don&apos;t send money to them.</p>
            </div>
            <div>
              <h3>Multi-currency account</h3>
              <p className="muted">Hold national currencies side by side, and get account details for bank transfers. We&apos;ll confirm which currencies are available before launch.</p>
            </div>
            <Choice label="Currency" value={currency} options={CURRENCIES.map((c) => ({ value: c.id, label: c.id }))} onChange={(c) => setCurrency(c)} />
            <Choice label="When a payment arrives" value={demo.convert} options={[{ value: false, label: `Keep it in ${currency}` }, { value: true, label: "Turn it into USDC" }]} onChange={(on: boolean) => step({ type: "convert", on })} />
            <Choice label="Add to your agent's budget" value={demo.share} options={SHARES.map((p) => ({ value: p, label: p ? `${p}%` : "Nothing" }))} onChange={(percent) => step({ type: "share", percent })} />
            <div className="pv-try">
              <span>Try getting paid</span>
              <div>{payments(currency).map((item) => <button key={item.name} type="button" className="btn" onClick={() => step({ type: "receive", item })}>{item.name} <span>{money(item.currency, item.amount)}</span></button>)}</div>
            </div>
            <div className="pv-foot"><button type="button" className="btn btn-sm pv-open" disabled>Open an account</button></div>
          </section>
          <section className="card pv-log" aria-label="Sample activity">
            <div className="card-head"><h3>Sample activity</h3><button type="button" className="btn btn-sm" onClick={() => step({ type: "reset" })}>Start again</button></div>
            {/* only the newest is read out: the whole list would be, each time */}
            <p className="pv-sr" role="status">{last ? `${last.text}, ${last.amount}. ${last.kind === "declined" ? "Declined" : last.kind === "spent" ? "Approved" : "Received"}. ${last.note}.` : ""}</p>
            {demo.log.length === 0 ? <p className="muted">Try a purchase or a payment, and it&apos;ll show here.</p> : (
              <ul>
                {demo.log.map((e) => (
                  <li key={e.id}>
                    <div><b>{e.text}</b><span>{e.note}</span></div>
                    <div className={`pv-${e.kind}`}><b>{e.kind === "received" ? "+" : e.kind === "spent" ? "-" : ""}{e.amount}</b><span>{e.kind === "declined" ? "Declined" : e.kind === "spent" ? "Approved" : "Received"}</span></div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

    </section>
  );
}
