import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LogoMark } from "@/components/Logo";
import { apiFetch } from "@/lib/api";
import { ApiUnavailable } from "@/components/ApiUnavailable";
import { PrintButton } from "./PrintButton";
import type { InvoiceDocument } from "@/lib/api-types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Invoice", robots: { index: false } };

type Params = { params: Promise<{ id: string; number: string }> };

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });

/**
 * An invoice (`upcoming`: the next period, due) or a receipt (a paid invoice, from the
 * registry's payment log). Owner-only; prints cleanly to PDF.
 */
export default async function InvoicePage({ params }: Params) {
  const { id, number } = await params;
  const { status, data } = await apiFetch<{ agent: { id: string; name: string }; doc: InvoiceDocument }>(
    `/api/agents/${encodeURIComponent(id)}/invoices/${encodeURIComponent(number)}`,
    { session: true },
  );
  if (status >= 500) return <ApiUnavailable what="this invoice" />;
  if (status === 404 || !data?.agent) notFound();
  const agent = data.agent;
  if (status === 403) {
    return (
      <div className="card" style={{ maxWidth: 560 }}>
        <h1 style={{ fontSize: 22, marginTop: 0 }}>Invoices are private</h1>
        <p className="muted">Connect the wallet that created {agent.name} to see its invoices and receipts.</p>
      </div>
    );
  }

  if (status >= 400 || !data.doc) throw new Error(`Orvyn API: invoice ${status}`);
  const doc = data.doc;
  const paid = doc.kind === "receipt";

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 820 }}>
      <div className="no-print" style={{ display: "flex", gap: 8, justifyContent: "space-between", flexWrap: "wrap" }}>
        <Link href={`/agents/${agent.id}`} className="btn">
          ← {agent.name}
        </Link>
        <PrintButton />
      </div>

      <article className="card invoice">
        <header className="invoice-head">
          <div>
            <div className="invoice-brand">
              <LogoMark size={28} /> <span className="brand-word">Orvyn</span>
            </div>
            <div className="invoice-party">
              <b>{doc.seller.name}</b>
              {doc.seller.address && <div>{doc.seller.address}</div>}
              {doc.seller.email && <div>{doc.seller.email}</div>}
              {doc.seller.taxId && <div>Tax ID: {doc.seller.taxId}</div>}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <h1 className="invoice-title">{paid ? "Receipt" : "Invoice"}</h1>
            <div className="mono">{doc.number}</div>
            <div className={`badge ${paid ? "live" : "warn"}`} style={{ marginTop: 6 }}>{paid ? "Paid" : "Due"}</div>
          </div>
        </header>

        <section className="invoice-meta">
          <div>
            <div className="faint">Bill to</div>
            {doc.billTo.details ? <div style={{ whiteSpace: "pre-wrap" }}>{doc.billTo.details}</div> : null}
            <div className="mono">{doc.billTo.account}</div>
          </div>
          <div>
            <div className="faint">{paid ? "Paid" : "Issued"}</div>
            <div>{day(doc.kind === "receipt" ? doc.payment.paidAt : doc.issuedAt)}</div>
            {doc.kind === "invoice" && (
              <>
                <div className="faint" style={{ marginTop: 8 }}>Due</div>
                <div>{day(doc.dueAt)}</div>
              </>
            )}
          </div>
          <div>
            <div className="faint">Agent</div>
            <div>
              {doc.agent.name} (${doc.agent.symbol})
            </div>
            <div className="mono faint">{doc.agent.id}</div>
          </div>
        </section>

        <table className="invoice-lines">
          <thead>
            <tr>
              <th>Description</th>
              <th>Period</th>
              <th style={{ textAlign: "right" }}>Qty</th>
              <th style={{ textAlign: "right" }}>Unit</th>
              <th style={{ textAlign: "right" }}>Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{doc.line.description}</td>
              <td>
                {day(doc.line.periodStart)} – {day(doc.line.periodEnd)}
              </td>
              <td style={{ textAlign: "right" }}>
                {doc.line.months} mo
              </td>
              <td style={{ textAlign: "right" }}>{doc.line.unitPrice}</td>
              <td style={{ textAlign: "right" }}>{doc.total}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4} style={{ textAlign: "right" }}>
                <b>Total</b>
              </td>
              <td style={{ textAlign: "right" }}>
                <b>
                  {doc.total} {doc.currency}
                </b>
              </td>
            </tr>
          </tfoot>
        </table>

        {doc.kind === "receipt" ? (
          <section className="invoice-foot">
            <div className="faint">Payment</div>
            <div>Paid on chain: {doc.payment.method}, by <span className="mono">{doc.payment.payer}</span>.</div>
            <div>
              {doc.payment.txHash ? (
                <>
                  Transaction{" "}
                  <a className="mono" href={`https://bscscan.com/tx/${doc.payment.txHash}`} style={{ textDecoration: "underline" }}>
                    {doc.payment.txHash}
                  </a>
                </>
              ) : (
                <>
                  Block{" "}
                  <a className="mono" href={`https://bscscan.com/block/${doc.payment.blockNumber}`} style={{ textDecoration: "underline" }}>
                    {doc.payment.blockNumber}
                  </a>
                </>
              )}{" "}
              · registry payment #{doc.payment.paymentIndex + 1}
            </div>
          </section>
        ) : (
          <section className="invoice-foot">
            <div className="faint">How to pay</div>
            <div>
              Pay from the agent page, or call the Orvyn registry on BNB Chain ({doc.total} USDT, USDC or BNB) at{" "}
              <span className="mono">{doc.payTo.contract}</span> with the agent ID <span className="mono">{doc.agent.id}</span> as the message. The
              agent can also pay from its own treasury.
            </div>
          </section>
        )}
      </article>
    </div>
  );
}
