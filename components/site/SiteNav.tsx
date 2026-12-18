"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const links = [["How it works","counter"],["Send a link","payment-links"],["Receipts","proof"],["Fees","fees"],["Questions","questions"]] as const;

export function SiteNav({brand}:{brand:ReactNode}) {
  const [active,setActive] = useState("");
  const drawer = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const sections = links.map(([,id]) => document.getElementById(id)).filter((section): section is HTMLElement => !!section);
    let frame = 0;
    const update = () => { frame=0; let current=""; for(const section of sections){if(section.getBoundingClientRect().top > Math.min(240,window.innerHeight*.32))break;current=section.id;} setActive(current); };
    const schedule = () => { if(!frame)frame=requestAnimationFrame(update); };
    const closeOutside = (event:PointerEvent) => {if(drawer.current?.open && !drawer.current.contains(event.target as Node))drawer.current.open=false;};
    const escape = (event:KeyboardEvent) => {if(event.key==="Escape" && drawer.current?.open){drawer.current.open=false;drawer.current.querySelector("summary")?.focus();}};
    update();window.addEventListener("scroll",schedule,{passive:true});window.addEventListener("resize",schedule);document.addEventListener("pointerdown",closeOutside);document.addEventListener("keydown",escape);
    return()=>{cancelAnimationFrame(frame);window.removeEventListener("scroll",schedule);window.removeEventListener("resize",schedule);document.removeEventListener("pointerdown",closeOutside);document.removeEventListener("keydown",escape);};
  },[]);
  const items = links.map(([label,id])=><a key={id} href={`#${id}`} aria-current={active===id?"location":undefined} onClick={()=>{if(drawer.current)drawer.current.open=false;}}>{label}</a>);
  return <header className="kd-head"><div className="kd-bar">{brand}<nav className="kd-links" aria-label="Main navigation">{items}</nav><div className="kd-end"><span className="kd-network"><i/> Naira rails · sandbox</span><details ref={drawer} className="kd-drawer"><summary aria-label="Section menu"><span/><span/></summary><nav aria-label="Mobile sections">{items}</nav></details></div></div></header>;
}
