import { Check, ShieldCheck } from "./icons";
import { QrMark } from "./QrMark";

export function CheckoutPreview() {
  return (
    <div className="relative mx-auto min-h-[520px] w-full max-w-[620px] sm:min-h-[600px] lg:min-h-[650px]">
      <div className="absolute inset-0 rounded-[22px] bg-lime" />

      <div className="absolute left-5 top-8 text-[11px] font-medium text-greendeep/70 sm:left-8 sm:top-10">
        Counter 02 · testnet preview
      </div>

      <div className="absolute right-5 top-7 rounded-[8px] bg-coral px-3 py-2 text-[11px] font-medium text-white sm:right-8 sm:top-9">
        0.5% merchant fee
      </div>

      <div className="absolute left-4 top-20 w-[79%] max-w-[360px] -rotate-[1.5deg] rounded-[18px] bg-greendeep p-4 text-paper shadow-lift sm:left-8 sm:top-24 sm:p-6">
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-paper/55">Checkout</span>
          <span className="inline-flex items-center gap-1.5 text-[10px] text-paper/55">
            <span className="h-1.5 w-1.5 rounded-full bg-lime" />
            Ready to scan
          </span>
        </div>

        <div className="mt-4 flex items-center gap-3 border-b border-white/10 pb-4">
          <div className="grid h-9 w-9 place-items-center rounded-[8px] bg-paper font-display text-[16px] text-greendeep">LA</div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-medium">
              Lagos Artisan Coffee
              <span className="inline-grid h-4 w-4 place-items-center rounded-full bg-lime text-greendeep">
                <Check size={11} />
              </span>
            </div>
            <div className="mt-0.5 font-mono text-[9px] text-paper/45">@lagoscoffee · verified merchant</div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-4">
          <div className="rounded-[12px] bg-white p-2">
            <QrMark className="h-[128px] w-[128px] sm:h-[148px] sm:w-[148px]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] text-paper/45">Customer pays</div>
            <div className="mt-1 flex items-end gap-1">
              <span className="font-display text-[39px] leading-[.9] tracking-[-.055em] sm:text-[46px]">10.00</span>
              <span className="mb-1 text-[10px] text-paper/55">tUSD8</span>
            </div>
            <div className="mt-2 text-[12px] font-medium text-lime">₦15,000</div>
            <div className="mt-4 text-[9px] leading-4 text-paper/40">Scan the code to check the business and pay.</div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/10 pt-4">
          <div>
            <div className="text-[9px] text-paper/40">Network fee</div>
            <div className="mt-1 text-[10px] font-medium text-paper/80">Covered by Kova</div>
          </div>
          <div>
            <div className="text-[9px] text-paper/40">Receipt</div>
            <div className="mt-1 flex items-center gap-1.5 text-[10px] font-medium text-paper/80">
              <ShieldCheck size={12} />
              ML-DSA-65
            </div>
          </div>
        </div>
      </div>

      <div className="receipt-cut absolute -bottom-1 right-4 w-[57%] max-w-[255px] -rotate-[2deg] rounded-t-[10px] bg-surface p-4 text-ink shadow-slip sm:bottom-5 sm:right-7 sm:p-5">
        <div className="flex items-start justify-between border-b border-line pb-3">
          <div>
            <div className="font-display text-[19px] leading-none tracking-[-.03em]">Payment receipt</div>
            <div className="mt-1 text-[9px] text-muted">04 Dec 2026 · 13:42</div>
          </div>
          <div className="font-mono text-[8px] text-muted">#0048</div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <div>
            <div className="text-[9px] text-muted">Merchant</div>
            <div className="mt-1 text-[11px] font-medium">Lagos Artisan Coffee</div>
          </div>
          <div className="grid h-10 w-10 place-items-center rounded-full border border-green/25 text-green">
            <ShieldCheck size={18} />
          </div>
        </div>

        <div className="mt-4 border-y border-dashed border-line py-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-[9px] text-muted">Settled to merchant</div>
              <div className="mt-1 font-display text-[28px] leading-none tracking-[-.04em]">9.95 <span className="font-sans text-[10px] tracking-normal text-muted">tUSD8</span></div>
            </div>
            <div className="pb-0.5 text-right text-[8px] text-muted">0.05 fee<br />paid by customer</div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-[8px] text-muted">
          <span>Exported for books</span>
          <span className="inline-flex items-center gap-1 font-medium text-green"><Check size={10} /> Sealed</span>
        </div>

        <div className="mt-3 flex h-5 items-end gap-[2px] opacity-50" aria-hidden="true">
          {Array.from({ length: 28 }).map((_, index) => (
            <span key={index} className="bg-ink" style={{ width: index % 3 === 0 ? 2 : 1, height: `${40 + (index * 13) % 55}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
