import { readableUnits, splitUnits } from "@/lib/workspace";
import { Rows } from "./Ui";
import type { FxQuote } from "@/lib/types";

export default function Settlement({ gross, fx, bps }: { gross: bigint; fx: FxQuote; bps: number }) {
  const {fee,net} = splitUnits(gross,bps);
  return <section className="wk-slip" aria-label="Settlement breakdown"><div className="wk-slip-top"><div className="wk-slip-copy"><span>Quoted settlement</span><h2>Merchant receives</h2><p className="wk-figure">{readableUnits(net)}<small>tUSD8</small></p></div>
    <svg className="wk-bars" viewBox="0 0 184 144" role="img" aria-label="The bill splits into merchant proceeds and a small checkout fee"><ellipse cx="93" cy="126" rx="64" ry="5" fill="#c1d35e"/><path d="m35 41 13-7 38 5-13 7z" fill="#fffefa"/><path d="m35 41 38 5v76l-38-5z" fill="#eeefe4"/><path d="m73 46 13-7v76l-13 7z" fill="#c6cbbd"/><path d="m89 50 14-8 42 5-14 8z" fill="#30966c"/><path d="m89 50 42 5v75l-42-5z" fill="#146744"/><path d="m131 55 14-8v75l-14 8z" fill="#094331"/><path d="m89 36 14-8 42 5-14 8z" fill="#ff9269"/><path d="m89 36 42 5v8l-42-5z" fill="#ed714b"/><path d="m131 41 14-8v8l-14 8z" fill="#ca5437"/><path d="M147 31h15v-8" fill="none" stroke="#536830" strokeDasharray="2 2"/></svg></div>
    <div className="wk-slip-bottom"><Rows rows={[["Bill total",`${readableUnits(gross)} tUSD8`],[`Checkout fee · ${bps/100}%`,`${readableUnits(fee)} tUSD8`],["USD reference rate",`₦${Number(fx.rate).toLocaleString("en-NG",{maximumFractionDigits:8})} / USD`],["Exchange rates by",<a key="fx" href="https://www.exchangerate-api.com" rel="noreferrer" target="_blank">ExchangeRate-API</a>],...(fx.observedAt ? [["Rate published (UTC)",fx.observedAt.slice(0,10)] as [string,string]] : [])]}/></div></section>;
}
