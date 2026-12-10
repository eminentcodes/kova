"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useWallet } from "@/components/WalletProvider";
import { isConfigured } from "@/lib/chain";

export { FieldIcon as Icon } from "@/components/site/FieldIcon";
import { FieldIcon as Icon } from "@/components/site/FieldIcon";
export function Heading({ title, intro, tag }: { title: string; intro: string; tag?: string }) {
  return <header className="wk-heading"><div><h1>{title}</h1><p>{intro}</p></div>{tag && <span className="wk-tag">{tag}</span>}</header>;
}
export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div className={`wk-note${error ? " wk-error" : ""}`} role={error ? "alert" : "status"}>{children}</div>;
}
export function messageOf(reason: unknown) { return reason instanceof Error ? ((reason as Error & {shortMessage?: string}).shortMessage || reason.message) : "Something went wrong. Please try again."; }
export function useJob() {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const lock = useRef(false);
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try { await action(); } catch (reason) { setError(messageOf(reason)); } finally { lock.current = false; setBusy(false); }
  }
  return {busy,error,run};
}
export function SignButton({ children, busy = false, disabled = false }: { children: ReactNode; busy?: boolean; disabled?: boolean }) {
  const wallet = useWallet();
  const [error,setError] = useState("");
  if (wallet.address && wallet.isCorrectChain) return <button type="submit" disabled={disabled || busy} className="wk-btn primary">{busy ? "Working…" : children}<Icon name="arrow"/></button>;
  return <><button type="button" className="wk-btn primary" disabled={disabled || busy || wallet.connecting} onClick={async () => { setError(""); try { if (wallet.address) await wallet.switchNetwork(); else await wallet.connect(); } catch (reason) { setError(messageOf(reason)); } }}>{wallet.address ? "Switch to Aevum" : wallet.connecting ? "Connecting…" : "Connect wallet"}<Icon name="wallet"/></button>{(error || wallet.error) && <Notice error>{error || wallet.error}</Notice>}</>;
}
export function CopyLink({ value, label = "Copy link" }: { value: string; label?: string }) {
  const [state,setState] = useState<"ready"|"copied"|"manual">("ready");
  useEffect(() => { setState("ready"); },[value]);
  return <><button className="wk-btn quiet" type="button" onClick={async () => { try { await navigator.clipboard.writeText(value); setState("copied"); } catch { setState("manual"); } }}><Icon name={state === "copied" ? "tick" : "copy"}/>{state === "copied" ? "Copied" : label}</button>{state === "manual" && <label className="wk-field">Select and copy the link<input value={value} readOnly onFocus={(event) => event.target.select()}/></label>}</>;
}
export function ModeTag() { return <span className="wk-mode"><i/>{isConfigured ? "Testnet" : "Awaiting deployment"}</span>; }
function watchFragment(listener: () => void) {
  window.addEventListener("hashchange",listener); window.addEventListener("popstate",listener);
  return () => { window.removeEventListener("hashchange",listener); window.removeEventListener("popstate",listener); };
}
export function useFragment() { return useSyncExternalStore<string | null>(watchFragment, () => window.location.hash.slice(1), () => null); }
export function useClock() {
  const [time,setTime] = useState(0);
  useEffect(() => { const tick = () => setTime(Math.floor(Date.now()/1000)); tick(); const timer = setInterval(tick,1000); return () => clearInterval(timer); },[]);
  return time;
}
export function Rows({ rows }: { rows: [string, ReactNode][] }) { return <dl className="wk-rows">{rows.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>; }
