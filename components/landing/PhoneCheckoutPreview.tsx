import { Check, ShieldCheck } from "./icons";

export function PhoneCheckoutPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[380px]">
      <div className="absolute -left-3 top-16 h-28 w-5 rounded-l-[5px] bg-lime/80" />
      <div className="absolute -right-3 top-28 h-14 w-5 rounded-r-[5px] bg-lime/80" />

      <div className="rounded-[30px] border border-white/10 bg-greendeep p-2 shadow-lift">
        <div className="rounded-[23px] bg-surface p-5 text-ink">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted">Confirm payment</span>
            <span className="font-mono text-[9px] text-muted">testnet</span>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-[9px] bg-green font-display text-[18px] text-paper">LA</div>
            <div>
              <div className="flex items-center gap-1.5 text-[12px] font-medium">
                Lagos Artisan Coffee
                <span className="inline-grid h-4 w-4 place-items-center rounded-full bg-greensoft text-green">
                  <Check size={11} />
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[9px] text-muted">@lagoscoffee</div>
            </div>
          </div>

          <div className="mt-5 rounded-[12px] border border-line bg-paper p-3">
            <div className="text-[9px] text-muted">You are paying</div>
            <div className="mt-1 flex items-end justify-between gap-3">
              <div className="font-display text-[34px] leading-none tracking-[-.05em]">10.00 <span className="font-sans text-[11px] tracking-normal text-muted">tUSD8</span></div>
              <div className="pb-1 text-right text-[10px] font-medium">₦15,000</div>
            </div>
            <div className="mt-2 text-[9px] text-muted">1 tUSD8 = ₦1,500.00 · quote locked</div>
          </div>

          <div className="mt-3 space-y-2 border-b border-line pb-4 text-[10px]">
            <div className="flex items-center justify-between text-muted">
              <span>Merchant receives</span>
              <span className="font-medium text-ink">9.95 tUSD8</span>
            </div>
            <div className="flex items-center justify-between text-muted">
              <span>Kova fee</span>
              <span className="font-medium text-ink">0.05 tUSD8</span>
            </div>
            <div className="flex items-center justify-between text-muted">
              <span>Network fee</span>
              <span className="font-medium text-green">Covered</span>
            </div>
          </div>

          <button type="button" className="mt-4 flex h-11 w-full items-center justify-center rounded-[9px] bg-green text-[12px] font-medium text-paper">
            Approve and pay
          </button>

          <div className="mt-3 flex items-center justify-center gap-1.5 text-[9px] text-muted">
            <ShieldCheck size={12} className="text-green" />
            Payee checked before funds move
          </div>
        </div>
      </div>

      <div className="absolute -bottom-4 right-5 rounded-[8px] bg-lime px-3 py-2 text-[10px] font-medium text-greendeep shadow-lift">
        No tQDAY needed
      </div>
    </div>
  );
}
