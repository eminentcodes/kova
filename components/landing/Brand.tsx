import Link from "next/link";

export function Brand({ inverted = false }: { inverted?: boolean }) {
  return <Link href="/" className={`kova-brand${inverted ? " inverted" : ""}`} aria-label="Kova home"><img src="/kova-mark.svg" alt="" width="36" height="36"/><span>kova</span></Link>;
}
