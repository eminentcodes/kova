import { Check, ShieldCheck } from "./icons";

export function ReceiptPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[370px]">
      <div className="overflow-hidden rounded-t-[12px] bg-green px-5 py-4 text-paper">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] text-paper/55">Confirmation of Payee</div>
            <div className="mt-1 text-[12px] font-medium">Lagos Artisan Coffee</div>
          </div>
          <div className="inline-flex items-center gap-1.5 text-[9px] font-medium text-lime">
            <Check size={11} />
            Verified merchant
          </div>
        </div>
      </div>

      <div className="receipt-cut rounded-b-[2px] bg-surface p-6 shadow-card">
        <div className="flex items-start justify-between border-b border-line pb-4">
          <div>
            <div className="font-display text-[23px] leading-none tracking-[-.035em]">Proof of payment</div>
            <div className="mt-1.5 font-mono text-[8px] text-muted">Receipt 0048 · 06 Dec 2026</div>
          </div>
          <div className="text-right">
            <div className="text-[9px] text-muted">Status</div>
            <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-green"><Check size={11} /> Settled</div>
          </div>
        </div>

        <div className="mt-5 flex items-end justify-between gap-4">
          <div>
            <div className="text-[9px] text-muted">Merchant received</div>
            <div className="mt-1 font-display text-[43px] leading-none tracking-[-.055em]">9.95 <span className="font-sans text-[11px] tracking-normal text-muted">tUSD8</span></div>
          </div>
          <div className="mb-1 text-right text-[9px] leading-4 text-muted">0.05 fee<br />paid by customer</div>
        </div>

        <div className="mt-5 space-y-2 border-y border-dashed border-line py-4 text-[10px]">
          <div className="flex justify-between gap-6 text-muted"><span>Customer paid</span><span className="font-medium text-ink">10.00 tUSD8</span></div>
          <div className="flex justify-between gap-6 text-muted"><span>Naira reference</span><span className="font-medium text-ink">₦15,000</span></div>
          <div className="flex justify-between gap-6 text-muted"><span>Network fee</span><span className="font-medium text-green">Covered by Kova</span></div>
          <div className="flex justify-between gap-6 text-muted"><span>Transaction</span><span className="font-mono text-[8px] text-ink">0x7d3a...41f9</span></div>
        </div>

        <div className="mt-4 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-green">
              <ShieldCheck size={13} />
              ML-DSA-65 seal
            </div>
            <p className="mt-1.5 max-w-[195px] text-[9px] leading-4 text-muted">Signed after settlement. The amount, merchant and time cannot be changed without breaking the seal.</p>
          </div>
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full border border-dashed border-green/40 text-center text-green">
            <div>
              <div className="text-[8px] font-medium">PQC</div>
              <div className="mt-0.5 text-[7px]">sealed</div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex h-7 items-end gap-[2px] opacity-40" aria-hidden="true">
          {Array.from({ length: 40 }).map((_, index) => (
            <span key={index} className="bg-ink" style={{ width: index % 4 === 0 ? 2 : 1, height: `${35 + (index * 17) % 60}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
