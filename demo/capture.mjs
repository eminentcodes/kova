import assert from "node:assert/strict";
import {mkdir, readFile, writeFile} from "node:fs/promises";
import {join} from "node:path";
import {setTimeout as pause} from "node:timers/promises";
import {formatUnits, keccak256, parseUnits, toHex} from "viem";
import {walletPage} from "../scripts/check-wallet-flows.mjs";

const width=920, height=776;
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const link=(page,name)=>page.getByRole("link",{name,exact:true});
const now=()=>performance.now()/1000;

function cursorLayer() {
  document.addEventListener("DOMContentLoaded",()=>{
    const cursor=document.createElement("div"); cursor.setAttribute("aria-hidden","true");
    cursor.style.cssText="position:fixed;top:0;left:0;z-index:2147483647;pointer-events:none;transform:translate(-60px,-60px);filter:drop-shadow(0 1px 2px #18372855)";
    cursor.innerHTML='<svg width="25" height="30" viewBox="0 0 25 30"><path d="M3 2l18 15-8 1-4 9z" fill="#0b4032" stroke="#e1f478" stroke-width="2" stroke-linejoin="round"/></svg>';
    document.documentElement.append(cursor);
    addEventListener("pointermove",event=>{cursor.style.transform=`translate(${event.clientX-3}px,${event.clientY-3}px)`;},{capture:true});
    addEventListener("pointerdown",event=>{const ring=document.createElement("div");ring.style.cssText=`position:fixed;z-index:2147483646;pointer-events:none;left:${event.clientX-16}px;top:${event.clientY-16}px;width:32px;height:32px;border-radius:50%;border:2px solid #24865d`;document.documentElement.append(ring);ring.animate([{transform:"scale(.25)",opacity:1},{transform:"scale(1.6)",opacity:0}],{duration:420}).onfinish=()=>ring.remove();},{capture:true});
  },{once:true});
}

async function gesture(page,locator,click=false) {
  await locator.waitFor(); await locator.scrollIntoViewIfNeeded(); const box=await locator.boundingBox();assert(box);
  const next=[box.x+box.width*.51,box.y+box.height*.52];const previous=page.demoCursor||[210,365];
  for(let step=1;step<=16;step++) {const phase=step/16,weight=phase*phase*(3-2*phase);await page.mouse.move(previous[0]+(next[0]-previous[0])*weight,previous[1]+(next[1]-previous[1])*weight);await pause(16);}
  page.demoCursor=next;await pause(160);if(click) {await locator.click({delay:85});await pause(270);}
}

async function promptApproval(page,data) {
  return page.evaluate(({value,payer,contract,until})=>new Promise((resolve,reject)=>{
    const sheet=document.createElement('dialog');sheet.setAttribute('aria-label','Local demo wallet');
    sheet.style.cssText='background:#fffefa;color:#172018;border:1px solid #bbc8b8;border-radius:23px;padding:30px;width:min(390px,85vw);box-shadow:0 20px 65px #1326193b;font:16px Arial,sans-serif';
    const node=(tag,text,css)=>{const element=document.createElement(tag);element.textContent=text;element.style.cssText=css;sheet.append(element);return element;};
    node('div','KOVA DEMO WALLET  /  LOCAL ANVIL','color:#0b513d;font-size:11px;letter-spacing:1.8px;font-weight:700');
    node('h2','Authorize one bill','font-size:28px;line-height:1.1;margin:22px 0 12px');node('strong',value+' tUSD8','display:block;font-size:37px;letter-spacing:-1.8px;margin-bottom:14px');
    for(const [label,content] of [['Signing account',payer],['Checkout contract',contract],['Authorization expires',until]]) {node('small',label,'display:block;color:#5e6b61;margin-top:12px');node('div',content,'font:12px monospace;overflow-wrap:anywhere;margin-top:4px');}
    const deny=node('button','Cancel','margin:22px 8px 0 0;padding:11px 15px;background:#fffefa;border:1px solid #bbc8b8;border-radius:20px');
    const accept=node('button','Authorize payment','background:#0b513d;color:#fffefa;border:0;border-radius:20px;padding:12px 19px;font-weight:bold');
    const done=accepted=>{sheet.close();sheet.remove();accepted?resolve(true):reject(new Error('Authorization declined'));};
    accept.onclick=()=>done(true);deny.onclick=()=>done(false);sheet.oncancel=event=>{event.preventDefault();done(false);};document.body.append(sheet);sheet.showModal();
  }),{value:formatUnits(BigInt(data.message.value),6),payer:data.message.from,contract:data.message.to,until:new Date(Number(data.message.validBefore)*1000).toISOString().slice(11,19)+' UTC'});
}

export async function capture(browser,origin,fixture) {
  assert.equal(new URL(origin).hostname,'127.0.0.1');assert.equal(new URL(fixture.chain.rpcUrls.default.http[0]).hostname,'127.0.0.1');
  const {root,chain,client,operator,payer,treasury,relayer,checkout,token,balance,writeRegistry}=fixture;
  const directory=join(root,'.cache','demo'),raw=join(directory,'raw'),proof=join(directory,'proof');
  await mkdir(raw,{recursive:true});await mkdir(proof,{recursive:true});
  const handle='loom_and_hem',name='Loom & Hem',errors=[],parts=[],pages=new Map();let quoted,bill,sealed,approvals=0;
  async function open(id,account,authorize) {
    const page=await walletPage(browser,origin,account,fixture,errors,{viewport:{width,height},recordVideo:{dir:raw,size:{width,height}},reducedMotion:'no-preference'},authorize);
    pages.set(id,{page});await page.context().addInitScript(cursorLayer);return page;
  }
  async function take(id,actor,action) {
    const {page}=pages.get(actor);await page.bringToFront();await pause(220);const start=now();await action(page);await pause(750);
    parts.push({id,actor,start,end:now()});console.log('Captured',id,actor);
  }
  const tap=(page,control)=>gesture(page,control,true);
  const look=(page,control)=>gesture(page,control);
  const shop=await open('shop',operator);
  const buyer=await open('buyer',payer,async(page,data)=>{
    assert.equal(data.primaryType,'ReceiveWithAuthorization');assert.equal(data.domain.verifyingContract.toLowerCase(),token.toLowerCase());assert.equal(data.message.to.toLowerCase(),checkout.toLowerCase());assert.equal(data.message.from.toLowerCase(),payer.address.toLowerCase());assert.equal(BigInt(data.message.value),BigInt(quoted.quote.amount));
    await promptApproval(page,data);approvals++;
  });
  try {
    await shop.goto(origin);await shop.evaluate(()=>document.fonts.ready);await pause(1100);
    await take('solution','shop',async page=>{const hero=page.locator('.k-theatre');await look(page,hero.getByRole('heading'));await pause(550);await tap(page,link(hero,'Open app'));await look(page,page.getByRole('heading',{name:'Collect a payment'}));});
    await take('profile','shop',async page=>{
      await tap(page,page.getByRole('link',{name:/Profile.*Business name/}));await tap(page,page.getByRole('button',{name:/Set up profile/}));const sheet=page.getByRole('dialog');await tap(page,button(sheet,'Connect wallet'));
      for(const [label,value] of [['Business name',name],['Business handle',handle]]) {const field=sheet.getByLabel(label);await tap(page,field);await field.pressSequentially(value,{delay:55});}
      await tap(page,button(sheet,'Create profile'));await page.getByText('Awaiting verification',{exact:true}).waitFor();await writeRegistry('verify',[keccak256(toHex(handle)),true]);await tap(page,button(page,'Refresh profile'));await link(page,'Create a bill').waitFor();await look(page,page.getByRole('heading',{name}));
    });
    await take('quote','shop',async page=>{await tap(page,link(page,'Create a bill'));await tap(page,button(page,'₦15,000'));await pause(400);const response=page.waitForResponse(reply=>new URL(reply.url()).pathname==='/api/quote');await tap(page,button(page,'Review checkout'));const result=await response;quoted=await result.json();assert(result.ok(),quoted.error);assert.equal(quoted.fx.source,'ExchangeRate-API');assert(Number(quoted.fx.rate)>0);await look(page,button(page,'Get payment link and QR'));});
    await take('share','shop',async page=>{await tap(page,button(page,'Get payment link and QR'));await look(page,page.getByRole('img',{name:'Scan to open this checkout'}));await tap(page,button(page,'Share payment link'));await page.getByText('Payment link copied',{exact:true}).waitFor();bill=await page.evaluate(()=>navigator.clipboard.readText());assert.equal(bill,await link(page,'Open checkout').getAttribute('href'));assert.equal(new URL(bill).origin,origin);});
    await buyer.goto(bill);await buyer.getByText('@'+handle,{exact:true}).waitFor();await buyer.evaluate(()=>document.fonts.ready);
    const gasBefore=await client.getBalance({address:relayer.address}),buyerGasBefore=await client.getBalance({address:payer.address});
    await take('buyer','buyer',async page=>{await look(page,page.getByText('@'+handle,{exact:true}));await look(page,page.getByText('Payout address',{exact:true}));await tap(page,button(page.locator('form'),'Connect wallet'));await tap(page,button(page,'Approve and pay'));await page.getByRole('dialog',{name:'Local demo wallet'}).waitFor();await look(page,button(page,'Authorize payment'));await pause(650);});
    await take('settle','buyer',async page=>{await tap(page,button(page,'Authorize payment'));await link(page,'View payment receipt').waitFor();await look(page,link(page,'View payment receipt'));});
    await take('settle','shop',async page=>{await page.getByText('Bill paid',{exact:true}).waitFor();await look(page,page.getByText('Bill paid',{exact:true}));await look(page,link(page,'View sealed receipt'));});
    await take('receipt','shop',async page=>{await tap(page,link(page,'View sealed receipt'));await page.getByText('Receipt seal verified.',{exact:true}).waitFor();const download=page.waitForEvent('download');await tap(page,button(page,'Save signed JSON'));sealed=JSON.parse(await readFile(await (await download).path(),'utf8'));await tap(page,button(page,'Inspect seal'));await tap(page,button(page,'Test an edited copy'));await look(page,page.getByText(/Edited copy rejected:/));await pause(850);await tap(page,button(page,'Restore original'));await tap(page,button(page,'Close'));await page.getByText('Receipt seal verified.',{exact:true}).waitFor();});
    assert.equal(approvals,1);assert.deepEqual(errors,[]);assert.equal(sealed.receipt.orderId,quoted.quote.orderId);
    const tx=await client.getTransactionReceipt({hash:sealed.receipt.txHash}),log=tx.logs.find(entry=>entry.address.toLowerCase()===checkout.toLowerCase());assert(log && tx.status==='success');
    const gross=BigInt(quoted.quote.amount),fee=gross*BigInt(quoted.feeBps)/10000n;assert.equal(await balance(operator.address),gross-fee);assert.equal(await balance(treasury.address),fee);assert.equal(await balance(payer.address),100_000_000n-gross);assert.equal(parseUnits(sealed.receipt.amount,6),gross);
    const info=await (await shop.request.get(origin+'/.well-known/kova-pqc.json')).json();assert.equal(info.publicKey,sealed.publicKey);
    const buyerGasAfter=await client.getBalance({address:payer.address}),debit=gasBefore-await client.getBalance({address:relayer.address});assert.equal(buyerGasBefore,0n);assert.equal(buyerGasAfter,0n);assert.equal(debit,tx.gasUsed*tx.effectiveGasPrice);
    const run={network:'disposable-anvil',chainId:chain.id,issuer:{algorithm:sealed.algorithm,keyId:sealed.keyId,publicKey:info.publicKey},txHash:tx.transactionHash,blockNumber:Number(tx.blockNumber),blockHash:tx.blockHash,status:tx.status,checkout:tx.to,relayer:tx.from,event:{address:log.address,topics:log.topics,data:log.data},gasUsed:String(tx.gasUsed),effectiveGasPriceWei:String(tx.effectiveGasPrice),relayerDebitWei:String(debit),payerGasBeforeWei:String(buyerGasBefore),payerGasAfterWei:String(buyerGasAfter)};
    for(const [filename,data] of [['receipt',sealed],['run',run]]) await writeFile(join(proof,filename+'.json'),JSON.stringify(data,null,2)+'\n');
    for(const [actor,entry] of pages) {entry.stop=now();await entry.page.context().close();await entry.page.video().saveAs(join(raw,actor+'.webm'));}
    await writeFile(join(directory,'capture.json'),JSON.stringify({width,height,parts:parts.map(({id,actor,start,end})=>({id,actor,beforeEnd:pages.get(actor).stop-start,afterEnd:pages.get(actor).stop-end}))},null,2));
    console.log('PASS: real wallet approval, settlement, net balances and tamper rejection',tx.transactionHash);
  } finally {for(const {page} of pages.values()) if(!page.isClosed()) await page.context().close();}
}
