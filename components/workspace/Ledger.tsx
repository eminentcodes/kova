"use client";

import Link from "next/link";
import { formatLagosDateTime } from "@/lib/format";
import { paymentRailLabel } from "@/lib/labels";
import { formatKobo } from "@/lib/money";
import type { InvoiceView } from "@/lib/types";
import { Icon, Notice } from "./Ui";

export function InvoiceLedger({
  invoices,
  loading = false,
  error = "",
  role,
  emptyTitle,
  emptyBody,
}: {
  invoices: InvoiceView[];
  loading?: boolean;
  error?: string;
  role?: "MERCHANT" | "BUYER";
  emptyTitle: string;
  emptyBody: string;
}) {
  if (loading) return <Notice>Reading invoices...</Notice>;
  if (error) return <Notice error>{error}</Notice>;
  if (!invoices.length) {
    return (
      <div className="desk-empty">
        <span className="desk-empty-glyph">
          <Icon name="ticket" size={28} />
        </span>
        <div>
          <strong>{emptyTitle}</strong>
          <p>{emptyBody}</p>
        </div>
      </div>
    );
  }

  return (
    <ul className="desk-list desk-events">
      {invoices.map((invoice) => {
        const settled = invoice.status === "SETTLED";
        const href =
          settled && invoice.receiptId
            ? `/receipt/${invoice.receiptId}`
            : role === "MERCHANT"
              ? `/pay/${invoice.id}`
              : undefined;
        const detail = settled
          ? `${invoice.id} · ${formatLagosDateTime(invoice.settledAt || invoice.createdAt)} · ${paymentRailLabel(invoice.paymentRail)}`
          : `${invoice.id} · ${formatLagosDateTime(invoice.createdAt)} · Awaiting payment`;
        const body = (
          <>
            <span className="desk-row-icon">
              <Icon name={settled ? "ticket" : "clock"} />
            </span>
            <span>
              <strong>{invoice.itemDescription}</strong>
              <small>{detail}</small>
            </span>
            <b>
              {formatKobo(invoice.amountKobo, { decimals: false })}
              <small>{settled ? "Settled" : "Pending"}</small>
            </b>
            {href && <Icon name="chevron" size={15} />}
          </>
        );
        return (
          <li key={invoice.id}>
            {href ? (
              <Link href={href}>{body}</Link>
            ) : (
              <div className="desk-row">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
