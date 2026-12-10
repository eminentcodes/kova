import Link from "next/link";
import { FieldIcon, type FieldIconName } from "./FieldIcon";

const paths: {role:string;action:string;href:string;icon:FieldIconName}[] = [
  {role:"For merchants",action:"Price a bill in naira",href:"/app/checkout",icon:"till"},
  {role:"For senders",action:"Send a private claim link",href:"/app/drops",icon:"drop"},
  {role:"For the books",action:"Check a receipt’s seal",href:"/app/receipts",icon:"ticket"},
];
const answers = [
  ["Does my customer need gas?","No. For a live counter sale, the customer needs tUSD8 and signs the payment in their wallet. Kova’s relayer pays the network fee."],
  ["Is a claim link an invoice?","No. Checkout asks a customer to pay a merchant. Send by link does the opposite: the sender sets aside funds for the recipient to claim."],
  ["What happens if a link expires?","If nobody claims the funds, the sender can open the expired link and sign a refund. Kova doesn’t refund it automatically."],
  ["Does checkout use real money?","No. Aevum checkout moves test tokens, not bank deposits or real dollars. The examples on this page don’t create transactions."],
];
export function BeforeYouStart(){return <section className="k-wrap k-section kd-start" id="questions" data-reveal><div><p className="k-index">Getting started</p><h2>Pick your side<br/>of the counter.</h2><div className="kd-paths">{paths.map(path=><Link key={path.href} href={path.href}><FieldIcon name={path.icon} size={25}/><span><small>{path.role}</small>{path.action}</span><FieldIcon name="northeast" size={17}/></Link>)}</div></div><div className="kd-answers"><h3>Before you sign</h3>{answers.map(([question,answer])=><details key={question}><summary>{question}<span aria-hidden="true"/></summary><p>{answer}</p></details>)}</div></section>;}
