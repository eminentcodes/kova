"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { parseAbi, verifyTypedData, type Address, type Hex } from "viem";
import { useWallet } from "@/components/WalletProvider";
import { CHECKOUT_ADDRESS, isConfigured, publicClient } from "@/lib/chain";
import { ngnMoney, secondsLabel } from "@/lib/format";
import { checkoutDomain, hashFxQuote, orderNonce, orderQuoteTypes, receiveWithAuthorizationTypes, splitSignature, tusd8Domain } from "@/lib/quote";
import type { Merchant } from "@/lib/types";
import { api, readBill, readableUnits, receiptPath, splitUnits } from "@/lib/workspace";
import { Heading, messageOf, Notice, Rows, SignButton, useClock, useFragment, useJob } from "./Ui";
import { PaymentSlip } from "./PaymentSlip";

type Details = {handle:string;name:string;ngn:string;gross:bigint;bps:number;payout:Address;paid:boolean;live:ReturnType<typeof readBill>};
const counterAbi = parseAbi(["function quoteSigner() view returns (address)","function feeBps() view returns (uint256)"]);

async function resolve(id:string, fragment:string): Promise<Details> {
  if (id === "preview") throw new Error("This was a preview link. Ask the merchant for a testnet checkout.");
  const live = readBill(id,fragment);
  if (!isConfigured) throw new Error("Live checkout is not configured on this site.");
  const {quote,fx} = live;
  const [{merchant},signer,feeBps,status] = await Promise.all([api<{merchant:Merchant}>(`/api/merchants/${live.handle}`),publicClient.readContract({abi:counterAbi,address:CHECKOUT_ADDRESS,functionName:"quoteSigner"}),publicClient.readContract({abi:counterAbi,address:CHECKOUT_ADDRESS,functionName:"feeBps"}),api<{paid:boolean}>(`/api/orders/${id}`)]);
  if (!merchant.verified || merchant.handle !== live.handle || merchant.payout.toLowerCase() !== quote.merchant.toLowerCase()) throw new Error("We couldn’t verify who receives this payment. Do not pay this bill.");
  const valid = await verifyTypedData({address:signer,domain:checkoutDomain(),types:orderQuoteTypes,primaryType:"OrderQuote",message:{...quote,amount:BigInt(quote.amount),expiresAt:BigInt(quote.expiresAt)},signature:live.signature});
  if (!valid || hashFxQuote(fx).toLowerCase() !== quote.fxQuoteHash.toLowerCase()) throw new Error("Kova could not verify this quote. Ask the merchant for a fresh code.");
  return {live,paid:status.paid,name:merchant.name,handle:merchant.handle,ngn:fx.ngn,gross:BigInt(quote.amount),bps:Number(feeBps),payout:merchant.payout};
}

export default function Pay({id}:{id:string}) {
  const wallet = useWallet(); const time = useClock(); const fragment = useFragment(); const job = useJob();
  const [details,setDetails] = useState<Details>(); const [error,setError] = useState(""); const [tx,setTx] = useState<Hex>();
  useEffect(() => { if(fragment===null)return; let active=true; setDetails(undefined);setTx(undefined);setError(""); resolve(id,fragment).then(result=>{if(active)setDetails(result);}).catch(reason=>{if(active)setError(messageOf(reason));});return ()=>{active=false;}; },[id,fragment]);
  const remaining = details ? Number(details.live.quote.expiresAt)-time : 0;
  async function pay() {
    if (!details || details.paid || !wallet.address || !wallet.isCorrectChain || tx) return;
    const {quote,signature:quoteSignature} = details.live; const payer = wallet.address;
    const validBefore = BigInt(quote.expiresAt);
    await api<{available:boolean}>("/api/relay/pay");
    if (Number(quote.expiresAt) <= Date.now()/1000) throw new Error("Quote expired. Ask for a new bill.");
    const signature = await wallet.signTypedData({domain:tusd8Domain(),types:receiveWithAuthorizationTypes,primaryType:"ReceiveWithAuthorization",message:{from:payer,to:CHECKOUT_ADDRESS,value:details.gross,validAfter:0n,validBefore,nonce:orderNonce(quote.orderId)}});
    const result = await api<{hash:Hex}>("/api/relay/pay",{quote,quoteSignature,payer,validAfter:"0",validBefore:validBefore.toString(),...splitSignature(signature)});
    setTx(result.hash);
  }
  const settled=Boolean(tx || details?.paid);
  return <><Heading title="Customer checkout" intro={settled ? "This bill has been paid. You can open the receipt." : "Check the merchant and amount before you sign."}/>{error ? <Notice error>{error}</Notice> : !details ? <Notice>Reading checkout…</Notice> : <PaymentSlip kind="checkout" title={details.name} detail={`@${details.handle}`} amount={readableUnits(details.gross)} status={settled ? "Paid" : "Verified payee"}>
    <Rows rows={[["Bill in naira",ngnMoney(details.ngn)],...(!settled ? [["Merchant receives",`${readableUnits(splitUnits(details.gross,details.bps).net)} tUSD8`],["Merchant fee",`${readableUnits(splitUnits(details.gross,details.bps).fee)} tUSD8`]] as [string,string][] : []),["Payout address",<span key="payout" className="wk-address">{details.payout}</span>]]}/>
    {settled ? <Link className="wk-btn primary" href={receiptPath(tx ?? details.live.quote.orderId,details.live.fx,!tx)}>View payment receipt</Link> : <form className="wk-stack" onSubmit={event=>{event.preventDefault();void job.run(pay);}}><Rows rows={[["Your network fee","0 tQDAY · paid by Kova’s treasury"]]}/><Notice>{!time ? "Checking quote expiry…" : remaining <= 0 ? "Quote expired. Ask the merchant for a new bill." : `Quote expires in ${secondsLabel(remaining)}. Your wallet signs only for the bill total.`}</Notice><SignButton disabled={!time || remaining <= 0} busy={job.busy}>Approve and pay</SignButton></form>}{job.error && <Notice error>{job.error}</Notice>}</PaymentSlip>}</>;
}
