import type { CSSProperties } from "react";

const kovaStyle = {
  "--fee-front": "#0B513D",
  "--fee-top": "#2D7059",
  "--fee-side": "#073A2C",
} as CSSProperties;

const cardStyle = {
  "--fee-front": "#C9C1B0",
  "--fee-top": "#E2DCCF",
  "--fee-side": "#A9A08E",
} as CSSProperties;

export function FeeBars() {
  return (
    <div className="rounded-[16px] border border-line bg-surface p-5 shadow-card sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[12px] font-medium">Fee on a ₦15,000 sale</div>
          <div className="mt-1 text-[11px] text-muted">What leaves the merchant account</div>
        </div>
        <div className="rounded-[6px] bg-paper px-2.5 py-1.5 font-mono text-[9px] text-muted">06 Dec 2026</div>
      </div>

      <div className="mt-10 flex h-[260px] items-end justify-center gap-16 border-b border-line pb-0 sm:h-[300px] sm:gap-24">
        <div className="flex h-full flex-col items-center justify-end">
          <div className="mb-3 text-center">
            <div className="font-display text-[22px] leading-none tracking-[-.03em]">₦75</div>
            <div className="mt-1 text-[9px] text-muted">0.5%</div>
          </div>
          <div className="fee-block h-8 w-[76px] sm:h-10 sm:w-[92px]" style={kovaStyle} />
        </div>

        <div className="flex h-full flex-col items-center justify-end">
          <div className="mb-3 text-center">
            <div className="font-display text-[22px] leading-none tracking-[-.03em]">₦450–750</div>
            <div className="mt-1 text-[9px] text-coraldeep">3–5%</div>
          </div>
          <div className="fee-block h-[205px] w-[76px] sm:h-[245px] sm:w-[92px]" style={cardStyle} />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-12 sm:gap-20">
        <div className="text-center">
          <div className="text-[11px] font-medium">Kova</div>
          <div className="mt-1 text-[9px] text-muted">merchant sale</div>
        </div>
        <div className="text-center">
          <div className="text-[11px] font-medium">Card processor</div>
          <div className="mt-1 text-[9px] text-muted">typical 3–5% band</div>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-4 rounded-[9px] bg-paper px-3 py-2.5 text-[9px] text-muted">
        <span>Merchant keeps ₦14,925 on Kova</span>
        <span className="inline-flex items-center gap-1.5 font-medium text-green">
          <span className="h-1.5 w-1.5 rounded-full bg-green" />
          99.5% retained
        </span>
      </div>
    </div>
  );
}
