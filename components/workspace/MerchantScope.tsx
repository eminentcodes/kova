"use client";

import { useSyncExternalStore } from "react";
import { handlePattern } from "@/lib/workspace";

let selected = "";
const listeners = new Set<() => void>();
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function useMerchantScope() { return useSyncExternalStore(subscribe,()=>selected,()=>""); }
export function selectMerchant(handle: string) {
  if (!handlePattern.test(handle) || selected===handle) return;
  selected=handle; listeners.forEach(listener=>listener());
}
