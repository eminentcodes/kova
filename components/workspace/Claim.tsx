"use client";

import { useEffect, useState } from "react";
import type { Hex } from "viem";
import { useWallet } from "@/components/WalletProvider";
import { CHAIN_ID, LINKDROP_ADDRESS, explorerTx, hasLegacyTransfers } from "@/lib/chain";
import { formatDate } from "@/lib/format";
import { claimTypes, linkDropDomain, linkDropSecretHash, refundTypes } from "@/lib/quote";
import type { LinkDrop } from "@/lib/types";
import { api, hexId, readableUnits } from "@/lib/workspace";
import { Heading, Notice, Rows, SignButton, messageOf, useClock, useFragment, useJob } from "./Ui";
import { PaymentSlip } from "./PaymentSlip";

type State={drop:LinkDrop;status:"claimable"|"claimed"|"refunded"|"expired";linkDrop:string;chainId:number};
export default function Claim({id}:{id:string}) {
  const wallet=useWallet(), job=useJob(), time=useClock(), fragment=useFragment();
  const [state,setState]=useState<State>(),[secret,setSecret]=useState<Hex>(),[error,setError]=useState(""),[tx,setTx]=useState<Hex>(),[retry,setRetry]=useState(0);
  useEffect(()=>{if(fragment===null)return;const controller=new AbortController();setState(undefined);setError("");setSecret(undefined);setTx(undefined);
    if(id==="preview"){setError("This was a preview link. No funds were deposited or can be claimed.");return;}
    if(!hexId(id) || !hasLegacyTransfers){setError(hexId(id)?"Transfers are not connected on this site.":"Invalid claim link ID.");return;}
    if(hexId(fragment))setSecret(fragment);
    api<State>(`/api/linkdrops/${id}`,undefined,controller.signal).then(result=>{if(result.chainId!==CHAIN_ID || result.linkDrop.toLowerCase()!==LINKDROP_ADDRESS.toLowerCase() || result.drop.dropId.toLowerCase()!==id.toLowerCase())throw new Error("This link belongs to another deployment.");if(!controller.signal.aborted)setState(result);}).catch(reason=>{if(!controller.signal.aborted)setError(messageOf(reason));});return()=>controller.abort();
  },[id,retry,fragment]);
  const drop=state?.drop;const status=state?.status==="claimable" && time && drop && time>drop.expiresAt ? "expired" : state?.status;
  const isSender=!!drop && !!wallet.address && wallet.address.toLowerCase()===drop.sender.toLowerCase();
  const secretMatches=!!drop && !!secret && linkDropSecretHash(secret).toLowerCase()===drop.secretHash.toLowerCase();
  async function submit(){
    const address=wallet.address;if(!drop || !address || !wallet.isCorrectChain || !hexId(id) || tx)return;
    let result:{txHash:Hex};
    if(status==="expired" && isSender){const validUntil=BigInt(Math.floor(Date.now()/1000)+600);const signature=await wallet.signTypedData({domain:linkDropDomain(),types:refundTypes,primaryType:"Refund",message:{dropId:id,validUntil}});result=await api(`/api/linkdrops/${id}/refund`,{validUntil:String(validUntil),signature});setState(prev=>prev&&({...prev,status:"refunded"}));}
    else if(status==="claimable" && secretMatches){const intent=await api<{validUntil:string;recipient:string;secretHash:Hex}>(`/api/linkdrops/${id}/claim-intent`,{recipient:address});const validUntil=BigInt(intent.validUntil);if(intent.recipient.toLowerCase()!==address.toLowerCase() || intent.secretHash.toLowerCase()!==drop.secretHash.toLowerCase() || validUntil>BigInt(drop.expiresAt) || validUntil<BigInt(Math.floor(Date.now()/1000)))throw new Error("The claim intent does not match this drop.");const signature=await wallet.signTypedData({domain:linkDropDomain(),types:claimTypes,primaryType:"Claim",message:{dropId:id,secretHash:drop.secretHash,recipient:address,validUntil}});result=await api(`/api/linkdrops/${id}/claim`,{recipient:address,secret,validUntil:String(validUntil),signature});setState(prev=>prev&&({...prev,status:"claimed"}));}
    else throw new Error("This wallet cannot perform that action.");setTx(result.txHash);
  }
  return <><Heading title="Claim link" intro="Check the amount and where it will go."/>{error ? <div className="wk-stack"><Notice error>{error}</Notice><button className="wk-btn quiet" onClick={()=>setRetry(retry+1)}>Check again</button></div> : !drop ? <Notice>Reading transfer…</Notice> : <PaymentSlip kind="transfer" title="Recipient amount" amount={readableUnits(BigInt(drop.amount))} status={status === "claimable" ? "Ready to claim" : status === "claimed" ? "Claimed" : status === "refunded" ? "Refunded" : "Expired"}>
    <Rows rows={[["Sender",<span key="sender" className="wk-address">{drop.sender}</span>],["Expires",formatDate(drop.expiresAt)],...(wallet.address ? [["Connected wallet",<span key="wallet" className="wk-address">{wallet.address}</span>] as [string,React.ReactNode]]:[])]}/>
    {tx ? <a className="wk-text-link" href={explorerTx(tx)} target="_blank" rel="noreferrer">View confirmed transaction</a> : status==="claimable" && !secretMatches ? <Notice>Open the complete private link to claim. The public ID only shows status.</Notice> : status==="expired" && wallet.address && !isSender ? <Notice>Only the sender can refund this expired transfer.</Notice> : status==="claimable" || status==="expired" ? <form className="wk-stack" onSubmit={event=>{event.preventDefault();void job.run(submit);}}><SignButton busy={job.busy}>{status==="expired"?"Sign refund":"Sign claim"}</SignButton></form> : <Notice>This transfer has already been {status}.</Notice>}{job.error && <Notice error>{job.error}</Notice>}</PaymentSlip>}</>;
}
