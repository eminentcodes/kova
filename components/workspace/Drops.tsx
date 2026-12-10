"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { parseUnits, type Address, type Hex } from "viem";
import { useWallet } from "@/components/WalletProvider";
import { CHAIN_ID, LINKDROP_ADDRESS, isConfigured } from "@/lib/chain";
import { linkDropCreateNonce, linkDropSecretHash, receiveWithAuthorizationTypes, tusd8Domain } from "@/lib/quote";
import { api, hexId, readableUnits } from "@/lib/workspace";
import { CopyLink, Icon, ModeTag, Notice, Rows, SignButton, useJob } from "./Ui";
import { ActionRow, FlowScreen, Sheet, useLayer } from "./Layers";
import { AmountEntry } from "./AmountEntry";
import { Postage } from "./DeskArt";

type Prepared = {dropId:Hex;sender:Address;amount:string;expiresAt:number;secret:Hex;secretHash:Hex;validAfter:string;validBefore:string;chainId:number;linkDrop:Address;nonce:Hex};
const times = [[900,"15 minutes"],[86400,"24 hours"],[604800,"7 days"]] as const;

export default function Drops() {
  const wallet=useWallet(), router=useRouter(), job=useJob(), finder=useJob();
  const [amount,setAmount]=useState(""), [ttl,setTtl]=useState(86400), [lookup,setLookup]=useState("");
  const step=useLayer("step"), panel=useLayer(), review=useJob();
  const [link,setLink]=useState(""); const [recovery,setRecovery]=useState<Prepared>();
  const valid=/^\d{1,5}(\.\d{1,6})?$/.test(amount); const units=valid ? parseUnits(amount,6) : 0n;
  function checkAmount() {
    if (units<=0n || units>10_000_000_000n) throw new Error("Enter more than zero and at most 10,000 tUSD8, with up to six decimals.");
  }
  function share(url: string) { setLink(url); step.show("share",true); }
  async function create() {
    checkAmount();
    if (link || recovery) return;
    const origin=window.location.origin;
    if (!isConfigured) throw new Error("Transfers require deployed Aevum contracts.");
    const sender=wallet.address;
    if (!sender || !wallet.isCorrectChain) throw new Error("Connect a wallet on Aevum first.");
    const prepared=await api<Prepared>("/api/linkdrops/prepare",{sender,amount:units.toString(),ttlSeconds:ttl});
    if (!hexId(prepared.dropId) || !hexId(prepared.secret) || prepared.chainId!==CHAIN_ID || prepared.linkDrop.toLowerCase()!==LINKDROP_ADDRESS.toLowerCase() || sender.toLowerCase()!==prepared.sender.toLowerCase() || BigInt(prepared.amount)!==units || linkDropSecretHash(prepared.secret)!==prepared.secretHash || prepared.nonce!==linkDropCreateNonce(prepared.dropId) || Math.abs(prepared.expiresAt - Date.now()/1000 - ttl)>60) throw new Error("The prepared drop does not match your request.");
    const signature=await wallet.signTypedData({domain:tusd8Domain(),types:receiveWithAuthorizationTypes,primaryType:"ReceiveWithAuthorization",message:{from:sender,to:LINKDROP_ADDRESS,value:units,validAfter:BigInt(prepared.validAfter),validBefore:BigInt(prepared.validBefore),nonce:prepared.nonce}});
    setRecovery(prepared);
    const confirmed=await api<{status:string;dropId:Hex;txHash:Hex}>("/api/linkdrops",{sender,amount:prepared.amount,dropId:prepared.dropId,expiresAt:String(prepared.expiresAt),secretHash:prepared.secretHash,validAfter:prepared.validAfter,validBefore:prepared.validBefore,signature});
    if (confirmed.status!=="created" || confirmed.dropId!==prepared.dropId || !hexId(confirmed.txHash)) throw new Error("The transfer was not confirmed. Check its status before trying again.");
    share(`${origin}/claim/${prepared.dropId}#${prepared.secret}`);setRecovery(undefined);
  }
  async function inspect() {
    const text=lookup.trim(); if(hexId(text)){router.push(`/claim/${text}`);return;}
    let url:URL;try{url=new URL(text,window.location.origin);}catch{throw new Error("Enter a Kova claim link or its public ID.");}
    const id=url.pathname.split("/")[2];
    if(url.origin!==window.location.origin || url.pathname!==`/claim/${id}` || !hexId(id)) throw new Error("Enter a claim link from this Kova site or its public ID.");
    router.push(url.pathname+url.hash);
  }
  const stage = link ? "share" : isConfigured && (recovery || job.busy || (step.layer==="review" && units>0n)) ? "review" : "entry";
  const windowLabel = times.find(([seconds])=>seconds===ttl)![1];
  return <FlowScreen title={stage === "entry" ? "Send by link" : stage === "review" ? "Review transfer" : "Your claim link"} context="Send by link" back={stage === "review" && !job.busy && !recovery ? step.close : undefined}>
    {stage === "entry" ? <><AmountEntry currency="tUSD8" amount={amount} onChange={setAmount} presets={[5,20,100]} submit={()=>void review.run(async()=>{checkAmount();step.show("review");})} error={review.error && <Notice error>{review.error}</Notice>}>
      <ActionRow icon="clock" title={windowLabel} detail="Time for the recipient to claim" onClick={()=>panel.show("expiry")}/></AmountEntry><button className="desk-link desk-under" onClick={()=>panel.show("find")}><Icon name="search" size={16}/>Check an existing link</button></> : <section className="desk-paper desk-transfer wk-stack"><div className="desk-paper-head"><span>Recipient gets</span><ModeTag/></div><div className="desk-ticket-amount"><b>{readableUnits(units)}<small>tUSD8</small></b><Postage/></div>
      {stage === "share" ? <><Notice>Anyone with this link can claim it. Copy it before leaving this page, and share it only with the recipient.</Notice><div className="wk-actions"><CopyLink value={link}/><a className="wk-btn quiet" href={link} target="_blank" rel="noreferrer">Open claim page<Icon name="northeast" size={16}/></a></div><button className="wk-text-link" onClick={()=>{setLink("");setAmount("");step.show(null,true);}}>Start another transfer</button></> : <><Rows rows={[["Claim window",windowLabel],["Transfer fee","0 tUSD8"],["Network fee paid by","Kova"],["After expiry","Sender can request a refund"]]}/>
      {recovery ? <Notice>Keep this tab open. <a className="wk-text-link" href={`/claim/${recovery.dropId}#${recovery.secret}`} target="_blank" rel="noreferrer">Check this transfer’s status</a> before trying again.</Notice> : <form className="wk-stack" onSubmit={event=>{event.preventDefault();void job.run(create);}}><SignButton busy={job.busy}>Sign and create link</SignButton></form>}{job.error && <Notice error>{job.error}</Notice>}</>}
    </section>}
    {panel.layer === "expiry" && <Sheet title="Claim window" onClose={panel.close}><div className="desk-options">{times.map(([seconds,label])=><button key={seconds} aria-pressed={ttl===seconds} onClick={()=>{setTtl(seconds);panel.close();}}>{label}{ttl===seconds && <Icon name="tick" size={17}/>}</button>)}</div></Sheet>}
    {panel.layer === "find" && <Sheet title="Check a claim link" onClose={()=>{setLookup("");panel.close();}}><form className="wk-stack" onSubmit={event=>{event.preventDefault();void finder.run(inspect);}}><label className="wk-field">Private link or public ID<input value={lookup} onChange={event=>setLookup(event.target.value)} required autoComplete="off" spellCheck={false}/></label><button className="wk-btn primary">Check status</button>{finder.error && <Notice error>{finder.error}</Notice>}</form></Sheet>}
  </FlowScreen>;
}
