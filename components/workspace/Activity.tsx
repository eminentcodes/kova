"use client";

import { useState } from "react";
import { cleanHandle,handlePattern,readableUnits } from "@/lib/workspace";
import { Heading,Icon,Notice } from "./Ui";
import { Sheet, useLayer } from "./Layers";
import { Ledger, useFeed, type Feed } from "./Ledger";
import { selectMerchant, useMerchantScope } from "./MerchantScope";

function exportCsv(feed:Feed){
  const rows=[["Order","Transaction","Payer","Paid at (UTC)","Gross (base units)","Fee (base units)","Net (base units)"],...feed.payments.map(row=>[row.orderId,row.txHash,row.payer,new Date(row.paidAt*1000).toISOString(),row.amount,row.fee,String(BigInt(row.amount)-BigInt(row.fee))])];
  const url=URL.createObjectURL(new Blob([rows.map(row=>row.join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));const anchor=document.createElement("a");anchor.href=url;anchor.download=`kova-${feed.merchant.handle}-payments.csv`;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function Activity(){
  const query=useMerchantScope(), [handle,setHandle]=useState(query),[revision,setRevision]=useState(0),[inputError,setInputError]=useState("");
  const {feed,error}=useFeed(query,revision), panel=useLayer();
  const gross=feed?.payments.reduce((total,row)=>total+BigInt(row.amount),0n)??0n;const fees=feed?.payments.reduce((total,row)=>total+BigInt(row.fee),0n)??0n;
  return <><Heading title="Activity" intro="Confirmed sales and what reached the merchant."/><section className="desk-book"><div className="desk-shelf-head"><h2>Payment ledger</h2><button className="desk-link" onClick={()=>{setHandle(query);setInputError("");panel.show("merchant");}}><Icon name="shop" size={17}/>{query ? `@${query}` : "Choose merchant"}<Icon name="chevron" size={14}/></button></div>
    {feed && <div className="wk-stats"><div className="wk-stat">{feed.payments.length}<small>Payments shown</small></div><div className="wk-stat">{readableUnits(gross)}<small>Gross · tUSD8</small></div><div className="wk-stat">{readableUnits(gross-fees)}<small>Net · tUSD8</small></div></div>}
    <Ledger feed={feed} error={error} handle={query}/><div className="desk-book-end"><span>Latest 20 sales · last 5,000 blocks</span>{!!feed?.payments.length && <button className="wk-text-link" onClick={()=>exportCsv(feed)}>Export CSV</button>}{(feed || error) && <button className="wk-text-link" onClick={()=>setRevision(value=>value+1)}>Refresh</button>}</div></section>
    {panel.layer==="merchant" && <Sheet title="Choose merchant" onClose={panel.close}><form className="wk-stack" onSubmit={event=>{event.preventDefault();const normalized=cleanHandle(handle);if(!handlePattern.test(normalized)){setInputError("Enter a valid merchant handle.");return;}selectMerchant(normalized);setRevision(value=>value+1);panel.close();}}><label className="wk-field">Merchant handle<input required autoCapitalize="none" value={handle} onChange={event=>setHandle(event.target.value)}/></label>{inputError && <Notice error>{inputError}</Notice>}<button className="wk-btn primary">Show payments</button></form></Sheet>}</>;
}
