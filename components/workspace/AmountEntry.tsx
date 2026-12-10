import { FieldIcon } from "@/components/site/FieldIcon";
import { isConfigured } from "@/lib/chain";
import type { ReactNode } from "react";

export function AmountEntry({ currency, amount, onChange, presets, children, submit, busy, error }: { currency: "NGN" | "tUSD8"; amount: string; onChange: (value: string) => void; presets: number[]; children: ReactNode; submit: () => void; busy?: boolean; error?: ReactNode }) {
  const naira = currency === "NGN";
  const label = naira ? "Bill amount in naira" : "Send amount in tUSD8";
  return <form className="desk-paper" onSubmit={event => { event.preventDefault(); submit(); }}><fieldset disabled={busy} className="desk-entry"><legend className="sr-only">{label}</legend>
    <div className="desk-paper-head"><span>{naira ? "Bill amount" : "Send amount"}</span><span>{currency}</span></div>
    <label className="desk-amount"><span aria-hidden="true">{naira ? "₦" : "$"}</span><input aria-label={label} value={amount} placeholder="0.00" inputMode="decimal" autoComplete="off" maxLength={12} onChange={event=>onChange(event.target.value)}/></label>
    <div className="desk-presets" aria-label="Quick amounts">{presets.map(value=><button key={value} type="button" aria-pressed={Number(amount)===value} onClick={()=>onChange(String(value))}>{naira ? "₦" : "$"}{value.toLocaleString("en-NG")}</button>)}</div>
    <div className="desk-entry-settings">{children}</div>{error}
    <button className="wk-btn primary desk-wide" type="submit" disabled={busy || !isConfigured}>{busy ? "Preparing…" : naira ? "Review checkout" : "Review transfer"}<FieldIcon name="arrow" size={18}/></button>
    <p className="desk-footnote">{isConfigured ? "Aevum test funds only." : "Awaiting Aevum deployment. No payment links can be issued yet."}</p>
  </fieldset></form>;
}
