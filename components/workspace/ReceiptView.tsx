"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, messageOf } from "@/lib/client";
import { formatLagosDateTime } from "@/lib/format";
import { paymentRailLabel } from "@/lib/labels";
import { formatKobo } from "@/lib/money";
import type { ReceiptView as ReceiptData } from "@/lib/types";
import { Sheet, useLayer } from "./Layers";
import { PaymentSlip } from "./PaymentSlip";
import { CopyButton, Heading, Icon, Notice, Rows, ShareLink } from "./Ui";

type ReceiptResponse = {
  receipt: ReceiptData;
  verifyUrl: string;
  receiptUrl: string;
  qrDataUrl: string;
};

export default function ReceiptView({ id }: { id: string }) {
  const panel = useLayer();
  const [data, setData] = useState<ReceiptResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    api<ReceiptResponse>(`/api/receipts/${encodeURIComponent(id)}`, undefined, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(messageOf(reason));
      });
    return () => controller.abort();
  }, [id]);

  function saveSignedJson() {
    if (!data) return;
    const blob = new Blob(
      [
        JSON.stringify(
          {
            receipt: data.receipt,
            verifyUrl: data.verifyUrl,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `kova-${data.receipt.id}.json`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (error) {
    return (
      <>
        <Heading title="Payment receipt" intro="Signed proof of a settled Naira payment." />
        <Notice error>{error}</Notice>
        <div className="wk-actions wk-lower">
          <Link className="wk-btn quiet" href="/verify">
            Open verifier
          </Link>
        </div>
      </>
    );
  }

  if (!data) {
    return (
      <>
        <Heading title="Payment receipt" intro="Signed proof of a settled Naira payment." />
        <Notice>Reading receipt...</Notice>
      </>
    );
  }

  const { receipt } = data;

  return (
    <>
      <Heading
        title="Payment receipt"
        intro="Signed only after Kova verifies settlement. Share the QR or receipt ID with any staff member."
        tag="ML-DSA-65"
      />

      <PaymentSlip
        kind="receipt"
        title={receipt.merchantName}
        detail={receipt.itemDescription}
        amount={formatKobo(receipt.amountKobo)}
        status={receipt.status === "SETTLED" ? "Settled" : receipt.status}
      >
        <Rows
          rows={[
            ["Receipt ID", receipt.id],
            ["Invoice ID", receipt.invoiceId],
            ["Paid by", receipt.payerName || "Bank transfer guest"],
            ["Payment rail", paymentRailLabel(receipt.paymentRail)],
            ["Settled at", formatLagosDateTime(receipt.timestamp)],
            ["Signature", receipt.algorithm],
            ["Signing key", receipt.keyId],
            ["Signature preview", <span key="sig" className="wk-address">{receipt.signatureTruncated}</span>],
          ]}
        />

        <div className="desk-share wk-stack">
          <img
            className="wk-qr"
            src={data.qrDataUrl}
            width={280}
            height={280}
            alt={`QR code to verify receipt ${receipt.id}`}
          />
          <p className="wk-help" style={{ textAlign: "center", margin: 0 }}>
            Scan to open the public verifier, or enter receipt ID {receipt.id}.
          </p>
        </div>

        <div className="wk-actions">
          <Link className="wk-btn primary" href={`/verify/${encodeURIComponent(receipt.id)}`}>
            <Icon name="seal" />
            Open verifier
          </Link>
          <ShareLink
            url={data.verifyUrl}
            title={`Verify Kova receipt ${receipt.id}`}
            text={`${receipt.merchantName} — ${receipt.itemDescription} — ${formatKobo(receipt.amountKobo)}`}
            label="Share verification link"
            variant="quiet"
          />
          <CopyButton value={receipt.id} label="Copy receipt ID" />
          <button type="button" className="wk-btn quiet" onClick={saveSignedJson}>
            <Icon name="ticket" />
            Save signed JSON
          </button>
          <button type="button" className="desk-link" onClick={() => panel.show("seal")}>
            Inspect seal
            <Icon name="seal" size={16} />
          </button>
        </div>
      </PaymentSlip>

      {panel.layer === "seal" && (
        <Sheet title="Receipt seal" onClose={panel.close}>
          <Rows
            rows={[
              ["Algorithm", receipt.algorithm],
              ["Signing key", receipt.keyId],
              ["Receipt ID", receipt.id],
              ["Invoice ID", receipt.invoiceId],
              ["Merchant", receipt.merchantName],
              ["Settled at", formatLagosDateTime(receipt.timestamp)],
            ]}
          />
          <div className="wk-stack">
            <span className="desk-paper-head">Canonical payload</span>
            <pre className="wk-payload">{receipt.canonicalPayload}</pre>
          </div>
          <div className="wk-stack">
            <span className="desk-paper-head">Full ML-DSA-65 signature (Base64)</span>
            <pre className="wk-payload">{receipt.signature}</pre>
          </div>
          <p className="wk-help">
            Changing any signed field changes the canonical payload and breaks verification.
          </p>
        </Sheet>
      )}
    </>
  );
}
