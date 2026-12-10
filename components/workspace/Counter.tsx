"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { isConfigured } from "@/lib/chain";
import { ngnMoney, secondsLabel } from "@/lib/format";
import type { QuoteResponse } from "@/lib/types";
import { api, billPath, cleanHandle, handlePattern, receiptPath, validBill } from "@/lib/workspace";
import Settlement from "./Settlement";
import { ShareBill, Icon, ModeTag, Notice, useClock, useJob } from "./Ui";
import { ActionRow, FlowScreen, Sheet, useLayer } from "./Layers";
import { AmountEntry } from "./AmountEntry";
import { selectMerchant, useMerchantScope } from "./MerchantScope";

type Bill = {url: string; live: QuoteResponse};

function ScanBill({ bill, reset }: {bill:Bill; reset:()=>void}) {
  const [qr,setQr] = useState("");
  const [paid,setPaid] = useState(false);
  const [statusError,setStatusError] = useState(false);
  const time = useClock();
  const remaining = bill.live ? Number(bill.live.quote.expiresAt)-time : 0;
  const expired = Boolean(bill.live && time && remaining <= 0);
  useEffect(() => {
    let active = true;
    import("qrcode").then(({toDataURL}) => toDataURL(bill.url,{margin:4,width:420,errorCorrectionLevel:"L"})).then((image) => { if (active) setQr(image); }).catch(() => { if (active) setQr("error"); });
    return () => { active = false; };
  },[bill.url]);
  useEffect(() => {
    const live = bill.live;
    if (!live) return;
    const controller = new AbortController(); let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try { const state = await api<{paid:boolean}>(`/api/orders/${live!.quote.orderId}`,undefined,controller.signal); if (controller.signal.aborted) return; setStatusError(false); if (state.paid) { setPaid(true); return; } }
      catch { if (!controller.signal.aborted) setStatusError(true); }
      if (!controller.signal.aborted && Date.now()/1000 < Number(live!.quote.expiresAt) + 60) timer = setTimeout(poll,6000);
    }
    void poll(); return () => {controller.abort();clearTimeout(timer);};
  },[bill.live]);
  return <div className="desk-paper desk-share wk-stack"><div className="desk-paper-head"><span>{paid ? "Bill paid" : "Customer checkout"}</span><ModeTag/></div>
    {paid && bill.live ? <Link className="wk-btn primary" href={receiptPath(bill.live.quote.orderId,bill.live.fx,true)}>View sealed receipt<Icon name="ticket"/></Link> : expired ? <Notice>Quote expired. This code can no longer be used.</Notice> : <>{qr && qr !== "error" && <img className="wk-qr" src={qr} width="340" height="340" alt="Scan to open this checkout"/>}{qr === "error" && <Notice>Use the checkout link instead of the QR code.</Notice>}
    {time ? <div className="wk-note">Waiting for payment · <span role="timer">{secondsLabel(remaining)} left</span></div> : <Notice>Checking quote expiry…</Notice>}<p className="wk-help">Show the QR in person or send this bill to your customer. Both open the same checkout.</p><div className="wk-actions"><ShareBill url={bill.url} merchant={bill.live.merchant.name}/><a className="wk-btn quiet" href={bill.url} target="_blank" rel="noreferrer">Open checkout<Icon name="northeast"/></a></div></>}
    {statusError && <Notice error>Payment status is unavailable. Check Activity before creating another bill.</Notice>}<button className="wk-text-link" type="button" onClick={reset}>Start another bill</button></div>;
}

export default function Counter({ initialHandle }: {initialHandle:string}) {
  const scopedHandle=useMerchantScope();
  const [handle,setHandle] = useState(initialHandle || scopedHandle);
  const [editedHandle,setEditedHandle] = useState(initialHandle);
  const [handleError,setHandleError] = useState("");
  const [naira,setNaira] = useState("");
  const step = useLayer("step"), panel = useLayer();
  const [bill,setBill] = useState<Bill>(); const job = useJob();
  async function create() {
    const normalized = cleanHandle(handle);
    if (!handlePattern.test(normalized) || !validBill(naira)) throw new Error("Enter a merchant handle and a bill between ₦1 and ₦10,000,000 (up to two decimal places).");
    if (!isConfigured) throw new Error("Checkout requires deployed Aevum contracts.");
    const live = await api<QuoteResponse>("/api/quote", {handle:normalized,amountNgn:naira});
    const path = billPath(live); selectMerchant(live.merchant.handle);
    setBill({url:new URL(path,window.location.origin).href,live}); step.show("review");
  }
  const stage = bill && (step.layer === "share" || step.layer === "review") ? step.layer : "entry";
  function reset() { setBill(undefined); setNaira(""); step.show(null,true); }
  return <FlowScreen title={stage === "share" ? "Share checkout" : stage === "review" ? "Review checkout" : "New checkout"} context="Checkout" back={stage === "entry" ? undefined : step.close}>
    {stage === "share" && bill ? <ScanBill bill={bill} reset={reset}/> : stage === "review" && bill ? <div className="wk-stack"><div className="desk-review-head"><span><Icon name="shop"/>@{handle}</span><b>{ngnMoney(naira)}</b></div>
      <Settlement gross={BigInt(bill.live.quote.amount)} bps={bill.live.feeBps} fx={bill.live.fx}/>
      <button className="wk-btn primary desk-wide" onClick={()=>step.show("share")}><Icon name="qr"/>Get payment link and QR</button></div> : <AmountEntry currency="NGN" amount={naira} onChange={value=>{setBill(undefined);setNaira(value);}} presets={[5000,15000,30000]} submit={()=>void job.run(create)} busy={job.busy} error={job.error && <Notice error>{job.error}</Notice>}>
      <ActionRow icon="shop" title={handle ? `@${handle}` : "Choose a merchant"} detail="Receiving merchant · tap to change" onClick={()=>{setEditedHandle(handle);setHandleError("");panel.show("merchant");}}/></AmountEntry>}
    {panel.layer === "merchant" && <Sheet title="Receiving merchant" onClose={panel.close}><form className="wk-stack" onSubmit={event=>{event.preventDefault();const normalized=cleanHandle(editedHandle);if(!handlePattern.test(normalized)){setHandleError("Use 3–32 letters, numbers or underscores.");return;}setHandle(normalized);setBill(undefined);panel.close();}}><label className="wk-field">Merchant handle<input required autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={33} value={editedHandle} onChange={event=>setEditedHandle(event.target.value)}/></label>{handleError && <Notice error>{handleError}</Notice>}<button className="wk-btn primary">Use merchant</button></form></Sheet>}
  </FlowScreen>;
}
