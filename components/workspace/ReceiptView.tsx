"use client";

import { useEffect,useState } from "react";
import { formatUnits,parseUnits } from "viem";
import { CHECKOUT_ADDRESS,CHAIN_ID,explorerTx,isConfigured } from "@/lib/chain";
import { formatDate,ngnMoney } from "@/lib/format";
import type { SealedReceipt } from "@/lib/types";
import { api,hexId } from "@/lib/workspace";
import { Heading,Icon,Notice,Rows,messageOf } from "./Ui";
import { PaymentSlip } from "./PaymentSlip";
import { Sheet, useLayer } from "./Layers";

type KeyInfo={keyId:string;publicKey:string;algorithm:string};
function SignedSlip({sealed}:{sealed:SealedReceipt}){
  const panel=useLayer();
  const [tamper,setTamper]=useState(false),[seal,setSeal]=useState<"checking"|"valid"|"invalid"|"unavailable">("checking");
  const testing=panel.layer==="seal" && tamper;
  const original=sealed.receipt;const amount=testing ? formatUnits(parseUnits(original.amount,6)+1_000_000n,6) : original.amount;
  useEffect(()=>{if(panel.layer!=="seal")setTamper(false);},[panel.layer]);
  useEffect(()=>{const controller=new AbortController();setSeal("checking");Promise.all([api<KeyInfo>("/.well-known/kova-pqc.json",undefined,controller.signal),import("@/lib/pqc")]).then(([key,pqc])=>{if(controller.signal.aborted)return;const matching=key.keyId===sealed.keyId && key.algorithm==="ML-DSA-65" && sealed.algorithm===key.algorithm;const valid=matching && pqc.verifySealedReceipt({...sealed,receipt:{...sealed.receipt,amount}},key.publicKey);setSeal(valid?"valid":"invalid");}).catch(()=>{if(!controller.signal.aborted)setSeal("unavailable");});return()=>controller.abort();},[amount,sealed]);
  function save(){const url=URL.createObjectURL(new Blob([JSON.stringify(sealed,null,2)],{type:"application/json"}));const anchor=document.createElement("a");anchor.href=url;anchor.download=`kova-${original.orderId}.json`;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function resetCopy(){setTamper(false);panel.close();}
  return <PaymentSlip kind="receipt" title={original.merchant.name} detail={`@${original.merchant.handle}`} amount={original.amount} status="Paid">
    <Rows rows={[["Merchant fee",`${original.fee} tUSD8`],["Merchant received",`${original.net} tUSD8`],...(original.fx ? [["Bill in naira",ngnMoney(original.fx.ngn)] as [string,string]]:[]),["Paid at",formatDate(Date.parse(original.paidAt)/1000)]]}/>
    <Notice error={!testing && (seal==="invalid" || seal==="unavailable")}>{testing ? "Testing a separate copy. Your original hasn’t changed." : seal==="checking" ? "Checking the receipt seal…" : seal==="unavailable" ? "Seal check unavailable. The signature has not been verified." : seal==="invalid" ? "Seal invalid: contents or signature do not match." : "Receipt seal verified."}</Notice>
    <div className="wk-actions"><button className="wk-btn quiet" disabled={tamper || seal!=="valid"} onClick={save}>Save signed JSON</button><button className="desk-link" onClick={()=>panel.show("seal")}>Inspect seal<Icon name="seal" size={16}/></button></div>
    {panel.layer==="seal" && <Sheet title="Receipt seal" onClose={resetCopy}><Rows rows={[["Signing method",sealed.algorithm],["Published key",sealed.keyId],["Settlement block",original.blockNumber.toLocaleString()],["Payer",<span key="payer" className="wk-address">{original.payer}</span>]]}/><p className="wk-help">Test an edit without changing the original payment.</p>{testing && <Notice error={seal==="invalid"}>{seal==="invalid" ? `Edited copy rejected: ${amount} tUSD8 does not match the signed receipt.` : seal==="unavailable" ? "The seal check is unavailable." : "Checking edited copy…"}</Notice>}<button className="wk-btn quiet" onClick={()=>{setSeal("checking");setTamper(!testing);}}>{testing?"Restore original":"Test an edited copy"}</button><a className="desk-link" target="_blank" rel="noreferrer" href={explorerTx(original.txHash)}>View transaction<Icon name="northeast" size={15}/></a></Sheet>}
  </PaymentSlip>;
}
export default function ReceiptView({id,byOrder,fx}:{id:string;byOrder:boolean;fx?:string}){
  const [sealed,setSealed]=useState<SealedReceipt>(),[error,setError]=useState("");
  useEffect(()=>{if(id==="preview")return;const controller=new AbortController();setSealed(undefined);setError("");if(!hexId(id) || !isConfigured){setError(hexId(id)?"Receipts need a deployed checkout contract. Preview bills have no on-chain receipt.":"Invalid receipt reference.");return;}
    const query=new URLSearchParams({[byOrder?"orderId":"tx"]:id});if(fx && fx.length<=2000)query.set("fx",fx);
    api<{sealed:SealedReceipt}>(`/api/receipt?${query}`,undefined,controller.signal).then(result=>{const doc=result.sealed.receipt;if(doc.chainId!==CHAIN_ID||doc.checkout.toLowerCase()!==CHECKOUT_ADDRESS.toLowerCase()||(byOrder?doc.orderId:doc.txHash).toLowerCase()!==id.toLowerCase())throw new Error("Receipt does not match this payment.");if(!controller.signal.aborted)setSealed(result.sealed);}).catch(reason=>{if(!controller.signal.aborted)setError(messageOf(reason));});return()=>controller.abort();},[id,byOrder,fx]);
  return <><Heading title="Payment receipt" intro="Receipts come from confirmed checkout events."/>{id==="preview"?<Notice>No payment was made for this preview link. There is no receipt.</Notice>:error?<Notice error>{error}</Notice>:sealed?<SignedSlip sealed={sealed}/>:<Notice>Reading the payment event…</Notice>}</>;
}
