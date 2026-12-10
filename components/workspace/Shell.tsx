"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { WalletProvider, useWallet } from "@/components/WalletProvider";
import type { FieldIconName } from "@/components/site/FieldIcon";
import { shortAddress } from "@/lib/format";
import { Icon } from "./Ui";
import { Brand } from "@/components/landing/Brand";
import { LayerNavigation } from "./Layers";

const sections: { href: string; label: string; icon: FieldIconName }[] = [
  { href: "/app", label: "Home", icon: "home" },
  { href: "/app/checkout", label: "Checkout", icon: "till" },
  { href: "/app/activity", label: "Activity", icon: "ledger" },
  { href: "/app/receipts", label: "Receipts", icon: "ticket" },
  { href: "/app/profile", label: "Profile", icon: "shop" },
];

function WalletControl() {
  const wallet = useWallet();
  const [error, setError] = useState("");
  return <div className="wk-wallet"><button type="button" className="wk-btn quiet" disabled={wallet.connecting} title={wallet.address && wallet.isCorrectChain ? "Disconnect wallet" : undefined} onClick={async () => {
    setError("");
    if (!wallet.address) await wallet.connect();
    else if (!wallet.isCorrectChain) { try { await wallet.switchNetwork(); } catch { setError("Network switch was not completed."); } }
    else wallet.disconnect();
  }}><Icon name="wallet"/>{wallet.connecting ? "Connecting…" : !wallet.address ? "Connect wallet" : !wallet.isCorrectChain ? "Switch network" : shortAddress(wallet.address)}</button>
    {(error || wallet.error) && <span role="alert" className="wk-wallet-error">{error || wallet.error}</span>}</div>;
}

function Frame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const section = sections.find((item) => item.href === path);
  const publicPage = !path.startsWith("/app");
  const needsWallet = !publicPage || (!path.startsWith("/receipt/") && !path.endsWith("/preview"));
  const navItems = sections.map(item => <Link key={item.href} href={item.href} aria-current={path === item.href ? "page" : undefined}><Icon name={item.icon}/><span>{item.label}</span></Link>);
  return <div className={`wk${publicPage ? " wk-public" : ""}`}>
    <Suspense fallback={null}><LayerNavigation/></Suspense>
    <a className="wk-skip" href="#counter-content">Skip to content</a>
    {!publicPage && <aside className="wk-rail"><Brand/><nav aria-label="Main navigation">{navItems}</nav><div className="wk-rail-foot"><span className="wk-live-dot"/> Aevum testnet<small>Test funds only</small></div></aside>}
    <div className="wk-body"><header className="wk-top"><div className={publicPage ? "" : "desk-mobile-brand"}><Brand/></div>
      {section && <nav aria-label="Breadcrumb" className="wk-crumb">{path !== "/app" && <><Link href="/app">Home</Link><Icon name="chevron" size={13}/></>}<span aria-current="page">{section.label}</span></nav>}
      <div className="wk-top-end">{publicPage && <Link href="/app" className="desk-link">Open app<Icon name="northeast" size={15}/></Link>}{needsWallet && <WalletControl/>}</div></header>
      <main id="counter-content" className="wk-main"><div key={path} className="wk-page">{children}</div></main><footer className="wk-footer"><span>Kova · Aevum testnet</span><a href="https://heydamir.design/unslop" rel="noreferrer" target="_blank">Unslop by Damir Sokolovsky</a></footer>
    </div>{!publicPage && <nav className="desk-dock" aria-label="Mobile navigation">{navItems}</nav>}</div>;
}

export default function WorkspaceShell({ children }: { children: ReactNode }) {
  return <WalletProvider><Frame>{children}</Frame></WalletProvider>;
}
