import Link from "next/link";
import { FieldIcon } from "@/components/site/FieldIcon";
import { Banknote } from "./DeskArt";
import { ActionRow } from "./Layers";
import { ModeTag } from "./Ui";
import { RecentPayments } from "./Ledger";

export default function Home() {
  return <>
    <header className="desk-home-head"><h1>Payments</h1><ModeTag/></header>
    <section className="desk-collect" aria-labelledby="collect-title">
      <Banknote/>
      <div className="desk-copy"><h2 id="collect-title">Collect a payment</h2><p>Show a QR code in person or send a payment link.</p></div>
      <Link href="/app/checkout" className="desk-launch">New checkout<FieldIcon name="arrow" size={18}/></Link>
    </section>
    <div className="desk-shelves">
      <section aria-labelledby="recent-title"><div className="desk-shelf-head"><h2 id="recent-title">Recent payments</h2><Link href="/app/activity">View activity<FieldIcon name="arrow" size={15}/></Link></div><RecentPayments/></section>
      <section aria-labelledby="business-title"><div className="desk-shelf-head"><h2 id="business-title">Your business</h2></div>
        <ActionRow icon="shop" title="Profile" detail="Business name and payout wallet" href="/app/profile"/>
        <ActionRow icon="ticket" title="Receipts" detail="Find a receipt or verify its seal" href="/app/receipts"/>
      </section>
    </div>
  </>;
}
