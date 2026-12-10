import Link from "next/link";
import { Brand } from "@/components/landing/Brand";
import { BillTickets } from "./BillTickets";
import { CounterGuide } from "./CounterGuide";
import { Counterpieces } from "./Counterpieces";
import { FieldIcon } from "./FieldIcon";
import { SiteNav } from "./SiteNav";
import { FeeDesk } from "./FeeDesk";
import { BeforeYouStart } from "./BeforeYouStart";
import "./front-door.css";

function Open({text="Open app",href="/app",light=false}:{text?:string;href?:string;light?:boolean}){return <Link href={href} className={`k-button${light?" light":""}`}>{text}<FieldIcon name="northeast" size={17}/></Link>;}

export default function FrontDoor(){return <div className="k-site"><a href="#content" className="k-skip">Skip to content</a><SiteNav brand={<Brand/>}/>
  <main id="content"><section className="k-theatre"><Counterpieces/><div className="k-hero-center"><p className="k-overline"><span className="k-pip"/> Gasless point of sale</p><h1 aria-label="Naira on the bill. Dollars in the till."><span className="k-line"><span>Naira on the bill.</span></span><span className="k-line kd-punch"><span>Dollars in the till<span className="k-period">.</span></span></span></h1><p className="k-intro">Name your price in naira. Your customer pays in tUSD8, at the counter or from a payment link. Kova covers the network fee.</p><div className="k-buttons"><Open/></div><small className="k-network">Test funds only</small></div></section>
  <section id="counter" className="k-wrap k-section" data-reveal><div className="k-section-head"><div><p className="k-index">At the counter</p><h2>A sale, in sequence.</h2></div><p>Follow one ₦15,000 coffee order from the till to the merchant’s balance.</p></div><CounterGuide/></section>
  <section id="payment-links" className="k-band"><div className="k-wrap k-send" data-reveal><div><p className="k-index">Remote orders</p><h2>Their inbox.<br/>Your checkout.</h2><p>Taking an order over WhatsApp? Send the bill straight from Checkout. Your customer sees your business name and the amount before they sign. You both get a receipt once it’s paid.</p><Open text="Create a bill" href="/app/checkout" light/></div><div className="k-ticket-art"><BillTickets/><span>One bill, from checkout to receipt · illustration</span></div></div></section>
  <section id="proof" className="k-wrap k-section k-proof" data-reveal><figure className="k-imprint"><div className="k-proof-doc"><span>Kova / Settlement record</span><strong>Sale receipt</strong><div><span>Bill total</span><b>10.00 tUSD8</b></div><div><span>Merchant net</span><b>9.95 tUSD8</b></div><small>Specimen · not a settled payment</small></div><div className="k-imprint-stamp"><FieldIcon name="seal" size={48}/><b>Receipt seal</b></div></figure><div><p className="k-index">After the sale</p><h2>Paper can fade.<br/>Proof shouldn’t.</h2><p>Kova rebuilds a receipt from the payment event and signs it. Change the amount on a saved copy and the seal no longer verifies.</p><Link className="k-text" href="/app/receipts">Look up a receipt <FieldIcon name="northeast" size={17}/></Link></div></section>
  <FeeDesk/><BeforeYouStart/>
  <section className="k-close"><div className="k-wrap" data-reveal><div><p className="k-index">Your turn at the till</p><h2>Ring up a bill.</h2></div><Open text="Start a checkout" href="/app/checkout"/></div></section></main><footer className="k-wrap k-foot"><Brand/><span>QDay Aevum · Testnet</span><a href="https://heydamir.design/unslop" rel="noreferrer" target="_blank">Unslop by Damir Sokolovsky</a></footer></div>;}
