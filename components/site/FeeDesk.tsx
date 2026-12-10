"use client";

import { useState } from "react";
import { splitUnits } from "@/lib/workspace";

function naira(kobo:bigint){return `₦${(Number(kobo)/100).toLocaleString("en-NG",{minimumFractionDigits:kobo%100n ? 2 : 0,maximumFractionDigits:2})}`;}
function FeeSculpture({sale,amount,fee,net}:{sale:boolean;amount:string;fee:string;net:string}){
  return <figure className="kd-sculpture"><svg viewBox="0 0 420 274" role="img" aria-label={`Gross ${amount}, ${sale?"checkout":"transfer"} fee ${fee}, recipient gets ${net}. Fee slice enlarged for visibility.`}>
    <defs><linearGradient id="fee-ivory" x2="1" y2="1"><stop stopColor="#fffdf0"/><stop offset="1" stopColor="#e8e7d4"/></linearGradient><linearGradient id="fee-green" x2="1" y2="1"><stop stopColor="#327957"/><stop offset="1" stopColor="#124831"/></linearGradient><filter id="fee-cast" x="-40%" y="-150%" width="180%" height="400%"><feGaussianBlur stdDeviation="5"/></filter></defs>
    <path d="M40 227h315" stroke="#97b056" strokeDasharray="2 5"/><ellipse cx="182" cy="222" rx="121" ry="8" fill="#718b43" opacity=".32" filter="url(#fee-cast)"/>
    <g><path d="m57 78 24-13 70 6-23 15z" fill="#fffff5"/><path d="m57 78 71 8v134l-71-10z" fill="url(#fee-ivory)"/><path d="m128 86 23-15v134l-23 15z" fill="#c3c6ac"/></g>
    <g><path d="m176 83 25-14 74 6-24 16z" fill="#478464"/><path d="m176 83 75 8v134l-75-10z" fill="url(#fee-green)"/><path d="m251 91 24-16v134l-24 16z" fill="#093c2c"/></g>
    {sale && <g key={fee} className="k-stamp"><path d="m176 53 25-14 74 6-24 16z" fill="#ffa278"/><path d="m176 53 75 8v14l-75-8z" fill="#ec754e"/><path d="m251 61 24-16v14l-24 16z" fill="#c95838"/></g>}
    <path d={sale?"M277 49h16l8-10h12":"M277 77h18l8-11h10"} fill="none" stroke="#4f6330" strokeWidth="1.4"/><text x="315" y={sale?40:67} fontSize="14" fontWeight="630" fill="#20452d">{fee} fee</text>
    <g fill="#23412a" fontSize="13"><text x="58" y="251">Bill total</text><text x="174" y="251">{sale?"Merchant net":"Recipient net"}</text></g>
  </svg><figcaption>Illustrated split · fee detail enlarged</figcaption></figure>;
}
export function FeeDesk(){
  const [sale,setSale]=useState(true),[bill,setBill]=useState(15000);
  const bps=sale?50:0;const local=splitUnits(BigInt(bill)*100n,bps);
  return <section className="k-wrap kd-fee-wrap" id="fees" data-reveal><div className="kd-fee"><div className="kd-fee-head"><div><p className="k-index">Fee counter</p><h2>Follow every<br/>kobo.</h2><p>Change the bill. See the fee and the amount that reaches the receiving wallet.</p></div><FeeSculpture sale={sale} amount={naira(local.gross)} fee={naira(local.fee)} net={naira(local.net)}/></div>
    <div className="kd-desk"><div className="kd-controls"><div className="kd-toggle" aria-label="Payment type">{[true,false].map(value=><button key={String(value)} type="button" aria-pressed={sale===value} onClick={()=>setSale(value)}>{value?"Checkout":"Send by link"}</button>)}</div><label>Example bill<select value={bill} onChange={event=>setBill(Number(event.target.value))}>{[7500,15000,30000].map(value=><option key={value} value={value}>{naira(BigInt(value)*100n)}</option>)}</select></label></div><div className="kd-settlement" aria-live="polite"><div><small>Bill total</small><strong>{naira(local.gross)}</strong></div><div><small>Kova fee · {bps/100}%</small><strong>{naira(local.fee)}</strong></div><div><small>{sale?"Merchant receives":"Recipient receives"}</small><strong>{naira(local.net)}</strong></div></div></div><p className="kd-footnote">Fee illustration in naira. At checkout, your quote shows the exchange rate and the amount in tUSD8.</p></div></section>;
}
