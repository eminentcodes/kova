import type { ReactNode, SVGProps } from "react";

const ink = "currentColor";
const motifs = {
  home: <><path d="m2.8 10 9.2-7 9.2 7M5 9v11h5v-6h4v6h5V9"/><path d="m5 9 7-5.3L19 9v11h-5v-6h-4v6H5z" fill={ink} fillOpacity=".12"/></>,
  more: <>{[5,12,19].map(center=><circle key={center} cx={center} cy="12" r="1.8" fill={ink} stroke="none"/>)}</>,
  back: <path d="M20 12H5m6-6-6 6 6 6"/>, close: <path d="m6 6 12 12M18 6 6 18"/>,
  chevron: <path d="m9 5 7 7-7 7"/>, search: <><circle cx="10" cy="10" r="6.3"/><path d="m15 15 5 5"/></>,
  shop: <><path d="M3 10 5 4h14l2 6c-.4 3-3.6 3.7-5.5 1.5-1.8 2.1-5.2 2.1-7 0C6.5 13.7 3.5 13 3 10ZM5 13v7h14v-7M9 20v-4h5v4"/></>,
  till: <><path d="M4 13h15l2 4v3H3v-3z" fill={ink}/><path d="m6 12 1-7 2 1 2-2 2 2 2-2 2 1-1 7z" fill={ink} fillOpacity=".16"/><path d="m6 12 1-7 2 1 2-2 2 2 2-2 2 1-1 7M9 9h5"/><path d="M6 17h6" stroke="var(--icon-cut,#fff)"/></>,
  drop: <><path d="m3 12 7-7 4 4a2 2 0 0 0 3 3l3 3-7 7-3-3a2 2 0 0 0-3-3z" fill={ink} fillOpacity=".14"/><path d="m3 12 7-7 4 4a2 2 0 0 0 3 3l3 3-7 7-3-3a2 2 0 0 0-3-3zM9 11l4 4M16 3h5v5m0-5-4 4"/></>,
  ledger: <><path d="M3 20h18"/><path d="M4 12h4v5H4zm6-5h4v10h-4zm6-3h4v13h-4z" fill={ink} stroke="none"/><path d="M3 5h4M5 3v4"/></>,
  ticket: <><path d="M5 3h11l3 3v15l-3-2-3 2-3-2-3 2-2-1z" fill={ink} fillOpacity=".13"/><path d="M5 3h11l3 3v15l-3-2-3 2-3-2-3 2-2-1zM15 3v4h4M8 10h7M8 13h5"/><path d="m12 16 1.4 1.4 3-3"/></>,
  seal: <><path d="m12 2 3 2 3.5.5 1 3.4 2 3.1-1.5 3.3-.5 3.5-3.6 1.2-3.4 2.2-3.3-1.8-3.5-.6-1-3.5-2-3.3 1.6-3.3.6-3.4 3.5-1.1z" fill={ink} stroke="none"/><path d="m7.8 11.7 2.8 2.8 5.5-5.8" stroke="var(--icon-cut,#fff)" strokeWidth="1.9"/></>,
  wallet: <><path d="m4 7 12-4 1 4M3 8h17v12H3z" fill={ink} fillOpacity=".12"/><path d="m4 7 12-4 1 4M3 8h17v12H3zM15 12h6v4h-6z"/><circle cx="17.2" cy="14" r=".8" fill={ink} stroke="none"/></>,
  chat: <><path d="M4 5h16v11H9l-5 4V5Z" fill={ink} fillOpacity=".12"/><path d="M4 5h16v11H9l-5 4V5ZM8 9h8M8 12.5h5"/></>,
  qr: <><path d="M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5"/><path d="M7 7h4v4H7zm6 0h4v4h-4zm-6 6h4v4H7zm6 0h2v2h2v2h-4z" fill={ink} stroke="none"/></>,
  copy: <><path d="M4 15V4h10"/><path d="M8 8h10l2 2v11H8z" fill={ink} fillOpacity=".12"/><path d="M8 8h10l2 2v11H8zM11 13h5m-5 3h3"/></>,
  arrow:<path d="M3 12h16m-6-6 6 6-6 6"/>, northeast:<path d="M5 19 18 6M7 6h11v11"/>,tick:<path d="m3.8 12.4 4.8 4.7L20 5.8"/>,clock:<><circle cx="12" cy="12" r="8.5"/><path d="M12 6v6l4 2"/></>,
} satisfies Record<string,ReactNode>;

export type FieldIconName = keyof typeof motifs;
export function FieldIcon({name,size=20,...props}:{name:FieldIconName;size?:number} & SVGProps<SVGSVGElement>){
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke={ink} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" {...props}>{motifs[name]}</svg>;
}
