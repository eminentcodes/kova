"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api,hexId,receiptPath } from "@/lib/workspace";
import type { SealedReceipt } from "@/lib/types";
import { Heading,Icon,Notice,useJob } from "./Ui";
import { ActionRow, Sheet, useLayer } from "./Layers";

export default function Receipts(){
  const router=useRouter(),find=useJob(),check=useJob();
  const panel=useLayer();
  const [id,setId]=useState(""),[by,setBy]=useState("tx"),[json,setJson]=useState(""),[result,setResult]=useState<{valid:boolean;reason?:string;tx?:string}>();
  async function verify(){setResult(undefined);if(json.length>100_000)throw new Error("Receipt JSON is too large.");let input;try{input=JSON.parse(json);}catch{throw new Error("Paste valid sealed receipt JSON.");}const sealed:SealedReceipt=input?.sealed || input;if(!sealed?.receipt || typeof sealed.signature!=="string")throw new Error("A sealed receipt needs a receipt object and signature.");const response=await api<{valid:boolean;reason?:string}>("/api/receipt/verify",{sealed});setResult({...response,tx:response.valid && hexId(sealed.receipt.txHash)?sealed.receipt.txHash:undefined});}
  return <><Heading title="Receipts" intro="Find the original sale or check that a saved receipt hasn’t changed."/><div className="desk-library"><div className="desk-specimen"><div className="desk-specimen-title"><Icon name="ticket"/><span>Confirmed sales</span></div><h2>Payment receipts</h2><div className="desk-tear"/><div><small>From checkout events</small><Link href="/app/activity" className="desk-link">View activity<Icon name="northeast" size={15}/></Link></div></div>
    <div><div className="desk-shelf-head"><h2>Receipt tools</h2></div><div className="desk-list"><ActionRow icon="search" title="Find a receipt" detail="Use a transaction hash or an order ID" onClick={()=>panel.show("find")}/><ActionRow icon="seal" title="Verify a saved receipt" detail="Check the signature on a JSON copy" onClick={()=>panel.show("verify")}/></div></div></div>
    {panel.layer==="find" && <Sheet title="Find a receipt" onClose={panel.close}><form className="wk-stack" onSubmit={event=>{event.preventDefault();void find.run(async()=>{if(!hexId(id.trim()))throw new Error("Enter a 32-byte hexadecimal transaction hash or order ID.");router.push(receiptPath(id.trim(),undefined,by==="order"));});}}><label className="wk-field">Find by<select value={by} onChange={event=>setBy(event.target.value)}><option value="tx">Transaction hash</option><option value="order">Order ID</option></select></label><label className="wk-field">{by==="tx"?"Transaction hash":"Order ID"}<input placeholder="0x…" required value={id} onChange={event=>setId(event.target.value)} spellCheck={false}/></label><button className="wk-btn primary">Find receipt</button>{find.error && <Notice error>{find.error}</Notice>}</form></Sheet>}
    {panel.layer==="verify" && <Sheet title="Verify a saved receipt" onClose={panel.close}><p className="wk-help">Kova checks the saved contents against its published signing key.</p><form className="wk-stack" onSubmit={event=>{event.preventDefault();void check.run(verify);}}><label className="wk-field">Sealed receipt JSON<textarea required maxLength={100000} value={json} onChange={event=>{setJson(event.target.value);setResult(undefined);}} disabled={check.busy} spellCheck={false} placeholder={'{"receipt": …, "signature": …}'}/></label><button className="wk-btn primary" disabled={check.busy}>{check.busy?"Verifying…":"Verify seal"}</button>{check.error && <Notice error>{check.error}</Notice>}{result && <Notice error={!result.valid}>{result.valid?"Seal verified against Kova’s key.":result.reason||"Signature not valid."} {result.tx && <Link className="wk-text-link" href={receiptPath(result.tx)}>Look up the on-chain payment</Link>}</Notice>}</form></Sheet>}</>;
}
