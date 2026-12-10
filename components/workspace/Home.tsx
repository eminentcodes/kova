import Link from "next/link";
import { FieldIcon } from "@/components/site/FieldIcon";
import { Banknote, Postage } from "./DeskArt";
import { ActionRow } from "./Layers";
import { ModeTag } from "./Ui";
import { RecentPayments } from "./Ledger";

export default function Home() {
  return <><header className="desk-home-head"><div><p className="desk-kicker">Merchant overview</p><h1>Payment desk<span>.</span></h1></div><ModeTag/></header>
    <div className="desk-launchers"><section className="desk-collect"><div className="desk-copy"><p className="desk-caption"><FieldIcon name="till" size={18}/>Checkout</p><h2>Collect a<br/>payment.</h2><p>Show a QR at the counter or send the bill to your customer.</p><Link href="/app/checkout" className="desk-launch">New checkout<FieldIcon name="arrow" size={18}/></Link></div><Banknote/></section>
      <section className="desk-send"><Postage/><div className="desk-copy"><p className="desk-caption"><FieldIcon name="shop" size={18}/>Profile</p><h2>Your business</h2><p>The name and payout wallet your customers see at checkout.</p><Link href="/app/profile" className="desk-link">Open profile<FieldIcon name="arrow" size={17}/></Link></div></section></div>
    <div className="desk-shelves" data-reveal><section><div className="desk-shelf-head"><h2>Recent payments</h2><Link href="/app/activity">Activity<FieldIcon name="northeast" size={15}/></Link></div><RecentPayments/></section>
      <section><div className="desk-shelf-head"><h2>After a sale</h2></div><div className="desk-list"><ActionRow icon="ticket" title="Receipts" detail="Find a payment or verify its seal" href="/app/receipts"/><ActionRow icon="ledger" title="Sales ledger" detail="Review settled bills and export your sales" href="/app/activity"/></div></section></div></>;
}
