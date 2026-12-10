"use client";

import { useState } from "react";
import { FieldIcon, type FieldIconName } from "./FieldIcon";
import { CounterPress } from "./CounterPress";

const steps: {label:string; title:string; body:string; icon:FieldIconName; entry:string; amount:string; line:string; value:string}[] = [
  {label:"Price",title:"Start where your prices live.",body:"Type a naira amount. The counter shows the tUSD8 total, fee and merchant proceeds before the customer scans.",icon:"till",entry:"New bill",amount:"₦15,000",line:"At the fixed demo rate",value:"10.00 tUSD8"},
  {label:"Scan",title:"A name before a signature.",body:"The customer opens the checkout code and checks the verified business name, payout wallet and bill total before signing.",icon:"qr",entry:"Payee check",amount:"@lagoscoffee",line:"Customer approves",value:"10.00 tUSD8"},
  {label:"Settle",title:"Close the sale with proof.",body:"Kova submits the signed payment. Once the network confirms it, both sides can open a receipt and verify its seal.",icon:"seal",entry:"Merchant proceeds",amount:"9.95 tUSD8",line:"Checkout fee",value:"0.05 tUSD8"},
];
export function CounterGuide(){
  const [index,setIndex]=useState(0);const step=steps[index];
  return <div className="k-guide"><div><div className="k-options" aria-label="Checkout steps">{steps.map((item,position)=><button key={item.label} type="button" aria-pressed={position===index} aria-controls="guide-detail" onClick={()=>setIndex(position)}>{item.label}</button>)}</div><div className="k-switch k-guide-copy" id="guide-detail" key={step.label} aria-live="polite"><h3>{step.title}</h3><p>{step.body}</p></div></div><div className="k-cabinet"><CounterPress/><div className="k-cabinet-readout k-switch" key={index}><div><small>{step.entry}</small><strong>{step.amount}</strong></div><FieldIcon name={step.icon}/><div><small>{step.line}</small><strong>{step.value}</strong></div></div></div></div>;
}
