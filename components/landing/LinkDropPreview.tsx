import { ArrowRight, Check, LinkIcon } from "./icons";

export function LinkDropPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[430px]">
      <div className="rounded-[20px] border border-line bg-surface p-5 shadow-card">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-green text-paper">
              <LinkIcon size={16} />
            </div>
            <div>
              <div className="text-[12px] font-medium">Kova</div>
              <div className="mt-0.5 text-[9px] text-muted">Payment link</div>
            </div>
          </div>
          <div className="font-mono text-[9px] text-muted">13:41</div>
        </div>

        <div className="mt-5 rounded-[13px] rounded-tl-[3px] bg-greensoft p-4">
          <div className="text-[10px] text-green/70">You sent</div>
          <div className="mt-2 text-[13px] leading-5 text-ink">Here is the money for the shop. Claim it when you are ready.</div>
          <div className="mt-4 rounded-[9px] border border-green/15 bg-surface p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-display text-[24px] leading-none tracking-[-.04em]">20.00 tUSD8</div>
                <div className="mt-1 text-[9px] text-muted">No gas needed to claim</div>
              </div>
              <div className="grid h-8 w-8 place-items-center rounded-full bg-green text-paper">
                <ArrowRight size={14} />
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-1.5 font-mono text-[9px] text-green/75">
            <LinkIcon size={11} />
            kova.to/c/8F2A2C
          </div>
        </div>

        <div className="mt-5 border-t border-dashed border-line pt-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink">
                <Check size={13} className="text-green" />
                Recipient claims in one tap
              </div>
              <div className="mt-1 text-[9px] text-muted">The full 20.00 tUSD8 arrives. Kova covers the fee.</div>
            </div>
            <button type="button" className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[8px] bg-green px-3 text-[10px] font-medium text-paper">
              Claim funds
              <ArrowRight size={12} />
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 text-[9px]">
          <div>
            <div className="text-muted">Sender fee</div>
            <div className="mt-1 font-medium">0.00 tUSD8</div>
          </div>
          <div>
            <div className="text-muted">Link expiry</div>
            <div className="mt-1 font-medium">24 hours</div>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-4 left-5 rounded-[8px] bg-coral px-3 py-2 text-[10px] font-medium text-white shadow-lift">
        Unclaimed funds return to sender
      </div>
    </div>
  );
}
