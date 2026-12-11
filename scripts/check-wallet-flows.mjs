import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cp, mkdir, mkdtemp, readFile, realpath, rm, symlink, unlink } from "node:fs/promises";
import { createServer } from "node:net";
import { basename, dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { keccak256, parseUnits, toHex } from "viem";

const publicVars = ["RPC_URL","CHAIN_ID","TUSD8_ADDRESS","REGISTRY_ADDRESS","CHECKOUT_ADDRESS","LINKDROP_ADDRESS","QUOTE_SIGNER_ADDRESS","DEPLOY_BLOCK"].map(key=>`NEXT_PUBLIC_${key}`);
const serverVars = ["RELAYER_PRIVATE_KEY","QUOTE_SIGNER_PRIVATE_KEY","PQC_PUBLIC_KEY_BASE64","PQC_SECRET_KEY_BASE64","PQC_KEY_ID"];
const pick = keys=>Object.fromEntries(keys.filter(key=>process.env[key]!==undefined).map(key=>[key,process.env[key]]));
const button = (scope,name)=>scope.getByRole("button",{name,exact:true});
const link = (scope,name)=>scope.getByRole("link",{name,exact:true});
const signatures=new WeakMap();
const checked = async response=>{ const body=await response.json(); assert(response.ok(),`HTTP ${response.status()} for ${new URL(response.url()).pathname}: ${body.error||"request failed"}`); return body; };

export async function walletPage(browser, origin, account, fixture, errors, contextOptions={},authorize) {
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce",permissions:["clipboard-read","clipboard-write"],...contextOptions});
  let connected=false, network=31337;
  await context.exposeBinding("kovaTestWallet",async({page,frame},{method,params=[]})=>{
    assert(frame===page.mainFrame() && new URL(frame.url()).origin===origin);
    if(method==="eth_requestAccounts") connected=true;
    if(method==="eth_accounts" || method==="eth_requestAccounts") return connected?[account.address]:[];
    if(method==="eth_chainId") return toHex(network);
    if(method==="wallet_switchEthereumChain") { assert.equal(Number(params[0].chainId),fixture.chain.id); network=fixture.chain.id; return null; }
    assert(connected && network===fixture.chain.id);
    if(method==="eth_signTypedData_v4") {
      assert.equal(params[0].toLowerCase(),account.address.toLowerCase());
      const data=JSON.parse(params[1]); assert.equal(Number(data.domain.chainId),fixture.chain.id);
      const target={ReceiveWithAuthorization:fixture.token,Claim:fixture.transfer,Refund:fixture.transfer}[data.primaryType];
      assert(target && target.toLowerCase()===data.domain.verifyingContract.toLowerCase());
      if(authorize) await authorize(page,data);
      signatures.set(page,(signatures.get(page)||0)+1);
      return account.signTypedData(data);
    }
    if(method==="eth_sendTransaction") {
      const [request]=params;
      assert(account===fixture.operator && request.from.toLowerCase()===account.address.toLowerCase());
      assert.equal(request.to.toLowerCase(),fixture.registry.toLowerCase()); assert.equal(BigInt(request.value||0),0n);
      return fixture.operatorWallet.sendTransaction({to:fixture.registry,data:request.data,type:"legacy"});
    }
    throw new Error(`Unsupported test-wallet method: ${method}`);
  });
  await context.addInitScript(expected=>{if(location.origin===expected){window.ethereum={request:args=>window.kovaTestWallet(args)};Object.defineProperty(navigator,"share",{configurable:true,value:undefined});}},origin);
  const page=await context.newPage(); page.setDefaultTimeout(30000);
  page.on("pageerror",error=>errors.push(error.message));
  return page;
}

async function sign(page,label) {
  const form=page.locator("form").last(), connect=button(form,"Connect wallet"), submit=button(form,label);
  await connect.or(submit).first().waitFor();
  if(await connect.isVisible()) await connect.click();
  await submit.click();
}

async function download(page,label) {
  const [file]=await Promise.all([page.waitForEvent("download"),button(page,label).click()]);
  return readFile(await file.path(),"utf8");
}

async function exercise(browser,origin,fixture,restartAt) {
  const {chain,client,test,operator,payer,sender,recipient,treasury,relayer,transfer,balance,writeRegistry,legacyTransfer,fundSponsor}=fixture;
  const errors=[], handle="wallet_shop", name="Wallet Test Shop";
  const tab=account=>walletPage(browser,origin,account,fixture,errors);
  const goto=async(page,path)=>{
    const previous=new URL(page.url()), url=new URL(path,origin); assert.equal(url.origin,origin);
    const response=await page.goto(url.href);
    if(response) assert.equal(response.status(),200);
    else assert(previous.origin===origin && previous.pathname===url.pathname && previous.search===url.search && page.url()===url.href,"Expected a same-document navigation");
  };
  const shop=await tab(operator); await goto(shop,"/app/profile?panel=register");
  let sheet=shop.getByRole("dialog"); await button(sheet,"Connect wallet").click(); await sheet.getByLabel("Business name").fill(name); await sheet.getByLabel("Business handle").fill(handle);
  await sign(shop,"Create profile"); await shop.getByText("Awaiting verification",{exact:true}).waitFor();
  await shop.reload();await shop.getByRole("heading",{name}).waitFor();
  await writeRegistry("verify",[keccak256(toHex(handle)),true]); await button(shop,"Refresh profile").click(); await link(shop,"Create a bill").click();
  await button(shop,"₦15,000").click();
  const [quoteResponse]=await Promise.all([shop.waitForResponse(res=>new URL(res.url()).pathname==="/api/quote"),button(shop,"Review checkout").click()]);
  const {quote,fx,feeBps}=await checked(quoteResponse); assert.equal(fx.source,"ExchangeRate-API"); assert(Number(fx.rate)>0 && Date.now()-Date.parse(fx.observedAt)<2*86400000);
  await button(shop,"Get payment link and QR").click(); await shop.getByRole("img",{name:"Scan to open this checkout"}).waitFor();
  const bill=await link(shop,"Open checkout").getAttribute("href"); assert.equal(new URL(bill).pathname,`/pay/${quote.orderId}`);
  await shop.bringToFront(); await button(shop,"Share payment link").click(); await shop.getByText("Payment link copied",{exact:true}).waitFor(); assert.equal(await shop.evaluate(()=>navigator.clipboard.readText()),bill);
  await shop.evaluate(()=>Object.defineProperty(navigator,"share",{configurable:true,value:async data=>{window.sharedBill=data.url;}}));
  await button(shop,"Share payment link").click(); assert.equal(await shop.evaluate(()=>window.sharedBill),bill);
  const customer=await tab(payer); await goto(customer,bill); await customer.getByText(`@${handle}`,{exact:true}).waitFor();
  await test.setBalance({address:relayer.address,value:0n}); await sign(customer,"Approve and pay"); await customer.getByRole("alert").filter({hasText:/treasury cannot cover/}).waitFor();assert.equal(await balance(payer.address),100_000_000n);
  assert.equal(signatures.get(customer)||0,0);
  await fundSponsor();await sign(customer,"Approve and pay"); await link(customer,"View payment receipt").click(); await customer.getByText("Receipt seal verified.",{exact:true}).waitFor();
  const sealed=JSON.parse(await download(customer,"Save signed JSON")); const gross=BigInt(quote.amount), fee=gross*BigInt(feeBps)/10000n;
  assert.equal(sealed.receipt.orderId,quote.orderId); assert.equal(parseUnits(sealed.receipt.amount,6),gross);
  assert.equal(signatures.get(customer),1);
  assert.equal(await balance(operator.address),gross-fee); assert.equal(await balance(treasury.address),fee); assert.equal(await balance(payer.address),100_000_000n-gross);
  await button(customer,"Inspect seal").click(); await button(customer,"Test an edited copy").click(); await customer.getByText(/Edited copy rejected:/).waitFor();
  await button(customer,"Restore original").click(); await button(customer,"Close").click(); await customer.getByText("Receipt seal verified.",{exact:true}).waitFor();
  await goto(customer,"/app/receipts?panel=verify"); sheet=customer.getByRole("dialog"); await sheet.getByLabel("Sealed receipt JSON").fill(JSON.stringify(sealed)); await button(sheet,"Verify seal").click(); await sheet.getByText(/Seal verified against Kova/).waitFor();
  await goto(customer,"/app/receipts?panel=find"); await sheet.getByRole("combobox").selectOption("order"); await sheet.getByRole("textbox",{name:"Order ID",exact:true}).fill(quote.orderId); await button(sheet,"Find receipt").click(); await customer.getByText("Receipt seal verified.",{exact:true}).waitFor();
  await goto(shop,"/app/activity?panel=merchant"); sheet=shop.getByRole("dialog"); await sheet.getByLabel("Merchant handle").fill(handle); await button(sheet,"Show payments").click();
  const csv=await download(shop,"Export CSV"); assert(csv.includes(`${quote.orderId},${sealed.receipt.txHash},`) && csv.includes(`,${gross},${fee},${gross-fee}`));
  console.log("PASS: wallet connect and network switch, merchant registration and verification, live FX quote, QR and clipboard, signed payment, fee split, receipt seals and downloads, order lookup and activity CSV");

  const senderPage=await tab(sender), recipientPage=await tab(recipient);
  async function existingLink() {const {dropId,secret}=await legacyTransfer();return new URL(`/claim/${dropId}#${secret}`,origin);}
  const first=await existingLink(); await goto(recipientPage,first.pathname); await recipientPage.getByText(/public ID only shows status/).waitFor();
  await goto(recipientPage,first.href); await sign(recipientPage,"Sign claim"); await recipientPage.getByText("Claimed",{exact:true}).waitFor();
  assert.equal(await balance(recipient.address),20_000_000n); assert.equal(await balance(transfer),0n);
  console.log("PASS: funded transfer, status by public ID, recipient-signed private claim and recipient balance");
  const second=await existingLink(); const state=await checked(await senderPage.request.get(origin+"/api/linkdrops/"+second.pathname.split("/").at(-1)));
  const stamp=state.drop.expiresAt+3; await test.setNextBlockTimestamp({timestamp:BigInt(stamp)}); await test.mine({blocks:1});
  await restartAt(stamp); await senderPage.clock.setFixedTime(new Date(stamp*1000)); await goto(senderPage,second.pathname);
  await sign(senderPage,"Sign refund"); await senderPage.getByText("Refunded",{exact:true}).waitFor();
  assert.equal(await balance(sender.address),80_000_000n); assert.equal(await balance(transfer),0n);
  for(const account of [payer,sender,recipient]) assert.equal(await client.getBalance({address:account.address}),0n);
  assert.deepEqual(errors,[]); console.log(`PASS: escrow, public ID status, private recipient claim and expired sender refund on local chain ${chain.id}; users spent zero native gas`);
}

export async function checkWalletFlows(fixture,scenario=exercise) {
  const {root,chain}=fixture; assert(chain.id>=3133700 && chain.id<3233700 && new URL(chain.rpcUrls.default.http[0]).hostname==="127.0.0.1");
  const {chromium}=await import(process.env.KOVA_PLAYWRIGHT?pathToFileURL(resolve(process.env.KOVA_PLAYWRIGHT)).href:"playwright-core");
  const base=join(root,".cache"); await mkdir(base,{recursive:true}); const parent=await realpath(base); const directory=await mkdtemp(join(parent,"wallet-e2e-"));
  const probe=createServer(); await new Promise((done,fail)=>probe.once("error",fail).listen(0,"127.0.0.1",done)); const port=probe.address().port; await new Promise(done=>probe.close(done));
  const origin=`http://127.0.0.1:${port}`,next=join(root,"node_modules","next","dist","bin","next");
  const caFlags=(process.env.NODE_OPTIONS||"").split(/\s+/).filter(flag=>["--use-system-ca","--use-openssl-ca","--use-bundled-ca"].includes(flag));
  const env={...pick(Object.keys(process.env).filter(key=>/^(PATH|SystemRoot|SystemDrive|ComSpec|windir|HOME|USERPROFILE|APPDATA|LOCALAPPDATA|TMP|TEMP|TMPDIR|NEXT_TEST_WASM_DIR|NODE_EXTRA_CA_CERTS|NODE_USE_SYSTEM_CA|SSL_CERT_FILE|SSL_CERT_DIR)$/i.test(key))),...pick(publicVars),NODE_OPTIONS:caFlags.join(" "),NEXT_TELEMETRY_DISABLED:"1"};
  let server,browser,linked=false;
  async function stop() { if(server && server.exitCode===null && !server.signalCode){const exit=once(server,"exit");server.kill();await exit;}server=undefined; }
  async function start(stamp) {
    await stop(); const offset=stamp ? stamp*1000-Date.now() : 0;
    const args=offset?["--import",`data:text/javascript,${encodeURIComponent(`const current=Date.now;Date.now=()=>current()+(${offset});`)}`]:[];
    server=spawn(process.execPath,[...args,next,"start","--hostname","127.0.0.1","--port",String(port)],{cwd:directory,env:{...env,...pick(serverVars)},stdio:"ignore",windowsHide:true});
    for(let attempt=0;attempt<80 && server.exitCode===null;attempt++) {try{const response=await fetch(origin+"/api/health",{signal:AbortSignal.timeout(2500)});const health=await response.json();if(response.ok && health.chainId===chain.id && health.ok)return;}catch{}await delay(250);}
    throw new Error("The isolated production server did not report the disposable chain as healthy.");
  }
  try {
    for(const item of ["app","components","lib","public","package.json","package-lock.json","next.config.mjs","next-env.d.ts","tsconfig.json","postcss.config.mjs","tailwind.config.ts"]) await cp(join(root,item),join(directory,item),{recursive:true});
    await symlink(join(root,"node_modules"),join(directory,"node_modules"),process.platform==="win32"?"junction":"dir"); linked=true;
    const build=spawn(process.execPath,[next,"build"],{cwd:directory,env,stdio:"inherit",windowsHide:true}); assert.equal((await once(build,"exit"))[0],0,"Wallet-test production build failed");
    await start(); browser=await chromium.launch({executablePath:process.env.KOVA_CHROME||undefined}); await scenario(browser,origin,fixture,start);
  } catch(error) {
    const redact=value=>String(value).replace(/0x[\da-f]{64,}/gi,"[redacted]");
    if(error instanceof Error) {error.message=redact(error.message);error.stack=redact(error.stack||error.message);throw error;}
    throw new Error(redact(error));
  }
  finally { try {await browser?.close(); await stop();}finally{assert.equal(dirname(await realpath(directory)),parent);assert(basename(directory).startsWith("wallet-e2e-"));if(linked)await unlink(join(directory,"node_modules"));await rm(directory,{recursive:true,force:true,maxRetries:3});} }
}
