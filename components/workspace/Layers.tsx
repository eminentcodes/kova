"use client";

import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { FieldIcon, type FieldIconName } from "@/components/site/FieldIcon";

const changeEvent = "kova-layer";
function subscribe(listener: () => void) {
  window.addEventListener("popstate", listener);
  window.addEventListener(changeEvent, listener);
  return () => { window.removeEventListener("popstate", listener); window.removeEventListener(changeEvent, listener); };
}
const snapshot = () => window.location.search;
const serverSnapshot = () => "";

export function LayerNavigation() {
  const path = usePathname(), search = useSearchParams();
  useEffect(() => { window.dispatchEvent(new Event(changeEvent)); }, [path,search]);
  return null;
}

export function useLayer(key = "panel") {
  const search = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const layer = new URLSearchParams(search).get(key);
  function show(value: string | null, replace = false) {
    const url = new URL(window.location.href);
    if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
    if (url.href === window.location.href) return;
    const state = { kovaLayer: value ? key : null };
    if (replace) window.history.replaceState(state, "", url); else window.history.pushState(state, "", url);
    window.dispatchEvent(new Event(changeEvent));
  }
  function close() {
    if (window.history.state?.kovaLayer === key) window.history.back(); else show(null, true);
  }
  return { layer, show, close };
}

export function Sheet({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    dialog.showModal(); document.body.style.overflow = "hidden";
    return () => { dialog.close(); document.body.style.overflow = overflow; if (trigger?.isConnected) trigger.focus({ preventScroll: true }); };
  }, []);
  return <dialog ref={ref} className="desk-sheet" aria-labelledby={id} onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === ref.current) onClose(); }}>
    <div className="desk-sheet-inner"><div className="desk-sheet-head"><h2 id={id}>{title}</h2><button type="button" className="desk-icon-btn" aria-label="Close" onClick={onClose} autoFocus><FieldIcon name="close"/></button></div>{children}</div>
  </dialog>;
}

export function ActionRow({ icon, title, detail, href, replace, onClick }: { icon: FieldIconName; title: string; detail?: string; href?: string; replace?: boolean; onClick?: () => void }) {
  const content = <><span className="desk-row-icon"><FieldIcon name={icon}/></span><span><strong>{title}</strong>{detail && <small>{detail}</small>}</span><FieldIcon className="desk-chevron" name="chevron" size={16}/></>;
  return href ? <Link className="desk-row" href={href} replace={replace}>{content}</Link> : <button type="button" className="desk-row" onClick={onClick}>{content}</button>;
}

export function FlowScreen({ title, children, back, context }: { title: string; children: ReactNode; back?: () => void; context: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const last = useRef(title);
  useEffect(() => { if (last.current !== title) { ref.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: "instant" }); last.current = title; } }, [title]);
  return <div className="desk-flow"><div className="desk-flow-top">{back ? <button type="button" onClick={back}><FieldIcon name="back" size={16}/>Back</button> : <Link href="/dashboard"><FieldIcon name="back" size={16}/>Home</Link>}<span>{context}</span></div><h1 ref={ref} tabIndex={-1}>{title}</h1><div key={title} className="desk-stage">{children}</div></div>;
}
