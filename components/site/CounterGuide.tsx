"use client";

import { useState } from "react";
import { FieldIcon, type FieldIconName } from "./FieldIcon";
import { CounterPress } from "./CounterPress";

const steps: {label:string; title:string; body:string; icon:FieldIconName; entry:string; amount:string; line:string; value:string}[] = [
  {label:"Price",title:"Start with a Naira quote.",body:"Type the item and Naira amount. Kova locks the exact total and creates a single-use payment link and QR code.",icon:"till",entry:"New invoice",amount:"₦25,000",line:"Payment link + QR",value:"Ready to share"},
  {label:"Pay",title:"Wallet or bank transfer.",body:"The buyer pays in one tap from a funded Kova Wallet, or as a guest by bank transfer, card or USSD. A proxy payer can pay from anywhere.",icon:"wallet",entry:"Guest rail",amount:"₦25,000",line:"Settlement",value:"Instant"},
  {label:"Verify",title:"Close the sale with proof.",body:"On settlement, Kova signs the receipt with ML-DSA-65. Any staff member scans the QR to see VERIFIED & SETTLED—no owner bank app needed.",icon:"seal",entry:"Signed receipt",amount:"₦25,000",line:"Algorithm",value:"ML-DSA-65"},
];
export function CounterGuide(){
  const [index,setIndex]=useState(0);const step=steps[index];
  return <div className="k-guide"><div><div className="k-options" aria-label="Checkout steps">{steps.map((item,position)=><button key={item.label} type="button" aria-pressed={position===index} aria-controls="guide-detail" onClick={()=>setIndex(position)}>{item.label}</button>)}</div><div className="k-switch k-guide-copy" id="guide-detail" key={step.label} aria-live="polite"><h3>{step.title}</h3><p>{step.body}</p></div></div><div className="k-cabinet"><CounterPress/><div className="k-cabinet-readout k-switch" key={index}><div><small>{step.entry}</small><strong>{step.amount}</strong></div><FieldIcon name={step.icon}/><div><small>{step.line}</small><strong>{step.value}</strong></div></div></div></div>;
}
