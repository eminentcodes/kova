"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Brand } from "@/components/landing/Brand";
import type { FieldIconName } from "@/components/site/FieldIcon";
import { api, broadcastUser, SESSION_EVENT } from "@/lib/client";
import { formatKobo } from "@/lib/money";
import type { PublicUser } from "@/lib/types";
import { LayerNavigation } from "./Layers";
import { Icon } from "./Ui";

type Section = { href: string; label: string; icon: FieldIconName };

const merchantSections: Section[] = [
  { href: "/dashboard", label: "Home", icon: "home" },
  { href: "/dashboard/withdraw", label: "Withdraw", icon: "wallet" },
  { href: "/dashboard/whatsapp", label: "WhatsApp", icon: "chat" },
  { href: "/verify", label: "Verify", icon: "seal" },
];

const buyerSections: Section[] = [
  { href: "/dashboard", label: "Home", icon: "home" },
  { href: "/dashboard/whatsapp", label: "WhatsApp", icon: "chat" },
  { href: "/verify", label: "Verify", icon: "seal" },
  { href: "/", label: "Site", icon: "shop" },
];

function matches(path: string, href: string): boolean {
  if (href === "/") return path === "/";
  return path === href || path.startsWith(`${href}/`);
}

export default function WorkspaceShell({
  initialUser,
  children,
}: {
  initialUser: PublicUser | null;
  children: ReactNode;
}) {
  const path = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<PublicUser | null>(initialUser);
  const isApp = path.startsWith("/dashboard");
  const publicPage = !isApp;
  const sections = user?.role === "MERCHANT" ? merchantSections : buyerSections;
  const section = sections.find((item) => matches(path, item.href));
  const navItems = sections.map((item) => (
    <Link key={`${item.href}-${item.label}`} href={item.href} aria-current={matches(path, item.href) ? "page" : undefined}>
      <Icon name={item.icon} />
      <span>{item.label}</span>
    </Link>
  ));

  useEffect(() => {
    setUser(initialUser);
  }, [initialUser]);

  useEffect(() => {
    function onSession(event: Event) {
      setUser((event as CustomEvent<PublicUser | null>).detail ?? null);
    }
    window.addEventListener(SESSION_EVENT, onSession);
    return () => window.removeEventListener(SESSION_EVENT, onSession);
  }, []);

  async function signOut() {
    try {
      await api("/api/auth/logout", {});
    } finally {
      setUser(null);
      broadcastUser(null);
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div className={`wk${publicPage ? " wk-public" : ""}`}>
      <Suspense fallback={null}>
        <LayerNavigation />
      </Suspense>
      <a className="wk-skip" href="#counter-content">Skip to content</a>
      {!publicPage && (
        <aside className="wk-rail">
          <Brand />
          <nav aria-label="Main navigation">{navItems}</nav>
          <div className="wk-rail-foot">
            <span className="wk-live-dot" /> {user?.role === "MERCHANT" ? "Merchant desk" : "Buyer wallet"}
            <small>{user ? formatKobo(user.walletBalanceKobo) : "Sign in to continue"}</small>
          </div>
        </aside>
      )}
      <div className="wk-body">
        <header className="wk-top">
          <div className={publicPage ? "" : "desk-mobile-brand"}>
            <Brand />
          </div>
          {section && !publicPage && (
            <nav aria-label="Breadcrumb" className="wk-crumb">
              {path !== "/dashboard" && (
                <>
                  <Link href="/dashboard">Home</Link>
                  <Icon name="chevron" size={13} />
                </>
              )}
              <span aria-current="page">{section.label}</span>
            </nav>
          )}
          <div className="wk-top-end">
            {publicPage ? (
              <Link href={user ? "/dashboard" : "/login"} className="desk-link">
                Open app
                <Icon name="northeast" size={15} />
              </Link>
            ) : (
              <>
                {user?.role === "BUYER" && (
                  <span className="wk-tag">{formatKobo(user.walletBalanceKobo)}</span>
                )}
                <button type="button" className="wk-btn quiet" onClick={() => void signOut()}>
                  Sign out
                </button>
              </>
            )}
          </div>
        </header>
        <main id="counter-content" className="wk-main">
          <div key={path} className="wk-page">{children}</div>
        </main>
        <footer className="wk-footer">
          <span>Kova · Naira payments &amp; ML-DSA-65 receipts</span>
          <a href="https://heydamir.design/unslop" rel="noreferrer" target="_blank">
            Unslop by Damir Sokolovsky
          </a>
        </footer>
      </div>
      {!publicPage && (
        <nav className="desk-dock" aria-label="Mobile navigation">
          {navItems}
          <button type="button" onClick={() => void signOut()}>
            <Icon name="back" size={18} />
            <span>Sign out</span>
          </button>
        </nav>
      )}
    </div>
  );
}
