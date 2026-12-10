"use client";

import Link from "next/link";
import { useState } from "react";
import { keccak256, toHex, type Hex } from "viem";
import { useWallet } from "@/components/WalletProvider";
import { registryAbi } from "@/lib/abi";
import { REGISTRY_ADDRESS, explorerTx, publicClient } from "@/lib/chain";
import type { Merchant } from "@/lib/types";
import { api, cleanHandle, handlePattern } from "@/lib/workspace";
import { Notice, Rows, SignButton, useJob } from "./Ui";

export function ProfileSetup({onConfirmed}:{onConfirmed:()=>void}) {
  const wallet=useWallet(), save=useJob();
  const [name,setName]=useState(""), [handle,setHandle]=useState(""), [tx,setTx]=useState<Hex>();
  async function register() {
    const key=cleanHandle(handle), owner=wallet.address;
    if(!owner || !wallet.isCorrectChain || tx) return;
    if(!handlePattern.test(key) || !name.trim())throw new Error("Enter a business name and a handle of 3–32 lowercase letters, numbers or underscores.");
    const hash=await wallet.writeContract({abi:registryAbi,address:REGISTRY_ADDRESS,functionName:"register",args:[keccak256(toHex(key)),owner,key,name.trim(),""],type:"legacy"});
    setTx(hash);
    const receipt=await publicClient.waitForTransactionReceipt({hash});
    if(receipt.status!=="success"){setTx(undefined);throw new Error("Registration was not confirmed. You can try again.");}
    onConfirmed();
  }
  return <form className="wk-stack" onSubmit={event=>{event.preventDefault();void save.run(register);}}><label className="wk-field">Business name<input required maxLength={100} value={name} onChange={event=>setName(event.target.value)}/></label><label className="wk-field">Business handle<input required maxLength={32} autoCapitalize="none" spellCheck={false} value={handle} onChange={event=>setHandle(event.target.value)}/></label><Rows rows={[["Payout wallet",<span key="wallet" className="wk-address">{wallet.address}</span>]]}/><p className="wk-help">Your wallet pays tQDAY for this one-time registration. Kova covers gas on customer bills.</p><SignButton disabled={!!tx} busy={save.busy}>Create profile</SignButton>{tx && <a href={explorerTx(tx)} target="_blank" rel="noreferrer">View submitted registration</a>}{save.error && <Notice error>{save.error}</Notice>}</form>;
}

export function BusinessLookup() {
  const lookup=useJob(), [search,setSearch]=useState(""), [found,setFound]=useState<Merchant>();
  async function find() {
    setFound(undefined);const key=cleanHandle(search);
    if(!handlePattern.test(key))throw new Error("Enter a business handle with 3–32 letters, numbers or underscores.");
    setFound((await api<{merchant:Merchant}>(`/api/merchants/${key}`)).merchant);
  }
  return <><form className="wk-stack" onSubmit={event=>{event.preventDefault();void lookup.run(find);}}><label className="wk-field">Business handle<input required disabled={lookup.busy} value={search} onChange={event=>{setSearch(event.target.value);setFound(undefined);}} autoCapitalize="none"/></label><button className="wk-btn primary" disabled={lookup.busy}>Find business</button>{lookup.error && <Notice error>{lookup.error}</Notice>}</form>{found && <div className="wk-stack"><h3>{found.name}</h3><Rows rows={[["Status",found.verified ? "Verified" : "Awaiting verification"],["Payout wallet",<span key="payout" className="wk-address">{found.payout}</span>]]}/>{found.verified && <Link className="wk-btn quiet" href={`/app/checkout?merchant=${found.handle}`}>Use at checkout</Link>}</div>}</>;
}
