import type { ReactNode } from "react";
import { FieldIcon, type FieldIconName } from "@/components/site/FieldIcon";

const editions = {
  checkout: { label: "Customer copy", icon: "till" },
  transfer: { label: "Payout voucher", icon: "wallet" },
  receipt: { label: "Settlement record", icon: "seal" },
} satisfies Record<string, { label: string; icon: FieldIconName }>;

export function PaymentSlip({
  kind,
  title,
  detail,
  amount,
  status,
  children,
}: {
  kind: keyof typeof editions;
  title: string;
  detail?: string;
  amount: string;
  status: string;
  children: ReactNode;
}) {
  const edition = editions[kind];
  return (
    <section className={`desk-document desk-document-${kind}`}>
      <div className="desk-document-top">
        <div className="desk-document-edition">
          <span>
            <FieldIcon name={edition.icon} size={18} />
            {edition.label}
          </span>
          <small>{status}</small>
        </div>
        <h2>{title}</h2>
        {detail && <p className="desk-document-detail">{detail}</p>}
        <div className="wk-bill-amount">
          {amount} <small>NGN</small>
        </div>
      </div>
      <div className="desk-document-body wk-stack">{children}</div>
    </section>
  );
}
