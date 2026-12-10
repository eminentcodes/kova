"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useWallet } from "@/components/WalletProvider";
import { registryAbi } from "@/lib/abi";
import { REGISTRY_ADDRESS, isConfigured, publicClient } from "@/lib/chain";
import type { Merchant } from "@/lib/types";
import { ActionRow, Sheet, useLayer } from "./Layers";
import { Heading, Icon, ModeTag, Notice, Rows, SignButton } from "./Ui";
import { BusinessLookup, ProfileSetup } from "./ProfileTools";

const offline="Profile registration opens when checkout is deployed on Aevum.";

function ProfileScreen() {
  const wallet=useWallet(), panel=useLayer();
  const [profile,setProfile]=useState<Merchant>(), [loading,setLoading]=useState(true), [loadError,setLoadError]=useState(false), [revision,setRevision]=useState(0);
  useEffect(()=>{
    let active=true;
    const owner=wallet.address;
    if (!owner || !wallet.isCorrectChain || !isConfigured) {setLoading(false);return;}
    setLoading(true);setLoadError(false);
    publicClient.readContract({address:REGISTRY_ADDRESS,abi:registryAbi,functionName:"merchantByPayout",args:[owner],blockTag:"pending"}).then(result=>{
      const item=result as Merchant;
      if(active)setProfile(item.owner.toLowerCase()===owner.toLowerCase() ? item : undefined);
    }).catch(()=>{if(active)setLoadError(true);}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[wallet.address,wallet.isCorrectChain,revision]);
  const refresh=<button className="wk-text-link" onClick={()=>setRevision(value=>value+1)}>Refresh profile</button>;
  const readStatus=loading ? <Notice>Reading your profile…</Notice> : loadError ? <Notice error>Could not read your profile. {refresh}</Notice> : null;
  return <><Heading title="Profile" intro="The business behind your bills."/><div className="desk-library"><section className="desk-idcard"><div><Icon name="shop" size={26}/><ModeTag/></div><h2>{profile?.name || "Your storefront"}</h2><p>{profile ? `@${profile.handle}` : "Give customers a name they can check before they pay."}</p></section>
    <section><div className="desk-shelf-head"><h2>Business details</h2></div>{readStatus || (profile ? <div className="wk-stack"><Rows rows={[["Checkout status",profile.verified ? "Verified" : "Awaiting verification"],["Payout wallet",<span key="wallet" className="wk-address">{profile.payout}</span>]]}/>{profile.verified ? <Link className="wk-btn primary" href={`/app/checkout?merchant=${profile.handle}`}>Create a bill</Link> : <Notice>Kova must verify this business before it can issue bills.</Notice>}{refresh}</div> : <ActionRow icon="shop" title="Set up profile" detail="Business name, public handle and payout wallet" onClick={()=>panel.show("register")}/>)}
    <div className="desk-list"><ActionRow icon="wallet" title="How you get paid" detail="Settlement currency and fees" onClick={()=>panel.show("payouts")}/><ActionRow icon="search" title="Look up a business" detail="Check a payee by handle" onClick={()=>panel.show("find")}/></div></section></div>
    {panel.layer==="payouts" && <Sheet title="How you get paid" onClose={panel.close}><p className="wk-help">Test sales settle directly to your payout wallet in tUSD8. Kova’s treasury pays the network fee. The checkout fee is separate and comes out of the sale.</p><Notice>Naira is the bill currency, not a bank balance. USDT payments and naira bank withdrawals are not enabled.</Notice></Sheet>}
    {panel.layer==="register" && <Sheet title="Set up profile" onClose={panel.close}>{!isConfigured ? <Notice>{offline}</Notice> : !wallet.address || !wallet.isCorrectChain ? <div className="wk-stack"><p>Connect the wallet you’ll use to receive test payments.</p><SignButton>Continue</SignButton></div> : readStatus || (profile ? <Notice>This wallet already has a profile.</Notice> : <ProfileSetup onConfirmed={()=>{setRevision(value=>value+1);panel.show(null,true);}}/>)}</Sheet>}
    {panel.layer==="find" && <Sheet title="Look up a business" onClose={panel.close}>{isConfigured ? <BusinessLookup/> : <Notice>{offline}</Notice>}</Sheet>}
  </>;
}

export default function Profile(){const wallet=useWallet();return <ProfileScreen key={`${wallet.chainId}:${wallet.address}`}/>;}
