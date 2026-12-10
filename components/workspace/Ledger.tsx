"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { isConfigured } from "@/lib/chain";
import { formatDate, shortAddress } from "@/lib/format";
import type { Merchant, PaymentRecord } from "@/lib/types";
import { api, readableUnits, receiptPath } from "@/lib/workspace";
import { Icon, Notice, messageOf } from "./Ui";
import { useMerchantScope } from "./MerchantScope";

export type Feed = { merchant: Merchant; payments: PaymentRecord[] };
export function useFeed(handle: string, revision = 0) {
  const [feed,setFeed] = useState<Feed>(), [error,setError] = useState("");
  useEffect(() => {
    setFeed(undefined); setError("");
    if (!isConfigured || !handle) return;
    const controller = new AbortController();
    api<Feed>(`/api/merchants/${handle}/payments`, undefined, controller.signal).then(result => { if (!controller.signal.aborted) setFeed(result); }).catch(reason => { if (!controller.signal.aborted) setError(messageOf(reason)); });
    return () => controller.abort();
  }, [handle, revision]);
  return { feed, error };
}
export function Ledger({ feed, error, handle, limit }: { feed?: Feed; error: string; handle: string; limit?: number }) {
  if (!isConfigured) return <div className="desk-empty" role="status"><span className="desk-empty-glyph"><Icon name="ticket" size={26}/></span><div><strong>Payment history unavailable</strong><p>Confirmed sales will appear here once checkout is deployed on Aevum.</p></div></div>;
  if (!handle) return <p className="wk-help">Choose a merchant to see its confirmed sales.</p>;
  if (error) return <Notice error>{error}</Notice>;
  if (isConfigured && !feed) return <Notice>Reading payment events…</Notice>;
  if (!feed?.payments.length) return <div className="desk-empty"><span className="desk-empty-glyph"><Icon name="ticket" size={30}/></span><div><strong>No payments in this window</strong><p>No confirmed sales were found for this merchant in the last 5,000 blocks.</p></div></div>;
  return <ul className="desk-list desk-events">{feed.payments.slice(0,limit ?? feed.payments.length).map(row => <li key={row.txHash+row.orderId}><Link href={receiptPath(row.txHash)}><span className="desk-row-icon"><Icon name="ticket"/></span><span><strong>{shortAddress(row.payer)}</strong><small>{formatDate(row.paidAt)}</small></span><b>{readableUnits(BigInt(row.amount))}<small>tUSD8</small></b><Icon name="chevron" size={15}/></Link></li>)}</ul>;
}
export function RecentPayments() { const handle=useMerchantScope(), state=useFeed(handle); return <>{handle && <p className="desk-scope">@{handle}</p>}<Ledger {...state} handle={handle} limit={3}/>{isConfigured && !handle && <Link href="/app/activity?panel=merchant" className="desk-link">Choose merchant<Icon name="arrow" size={16}/></Link>}</>; }
