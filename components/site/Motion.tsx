"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export function Motion() {
  const path = usePathname();
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const selector = "[data-reveal], .wk-lower, .wk-strip";
    const targets = Array.from(document.querySelectorAll<HTMLElement>(selector));
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        (entry.target as HTMLElement).dataset.entered = "yes";
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.03 });
    function prepare() {
      for (const target of targets) {
        if (preference.matches || target.getBoundingClientRect().top < window.innerHeight) {
          target.dataset.entered = "yes";
          observer.unobserve(target);
        } else if (target.dataset.entered !== "yes") {
          target.dataset.entered = "waiting";
          observer.observe(target);
        }
      }
    }
    prepare();
    preference.addEventListener("change", prepare);
    return () => {
      observer.disconnect(); preference.removeEventListener("change", prepare);
      for (const target of targets) delete target.dataset.entered;
    };
  }, [path]);
  return null;
}
