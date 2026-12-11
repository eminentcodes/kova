import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes, randomInt } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { mock } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import createJiti from "jiti";
import solc from "solc";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { createPublicClient, createTestClient, createWalletClient, defineChain, http, keccak256, parseEther, toHex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { fundCheckoutGas } from "./treasury-gas.mjs";

const root = fileURLToPath(new URL("../",import.meta.url));
const source = path => readFileSync(resolve(root,path),"utf8");
const artifact = name => JSON.parse(source(`lib/abi/${name}.json`));
function testToken() {
  const file = "scripts/fixtures/TestDollar.sol";
  const input = {language:"Solidity",sources:{[file]:{content:source(file)}},settings:{evmVersion:"shanghai",viaIR:true,optimizer:{enabled:true,runs:200},outputSelection:{"*":{"*":["abi","evm.bytecode"]}}}};
  const output=JSON.parse(solc.compile(JSON.stringify(input),{import:name=>{const path=name.startsWith("@")?`node_modules/${name}`:name;return existsSync(resolve(root,path))?{contents:source(path)}:{error:"Missing test import"};}}));
  assert.deepEqual((output.errors||[]).filter(item=>item.severity==="error").map(item=>item.formattedMessage),[]);
  const token=output.contracts[file].TestDollar;
  return {abi:token.abi,bytecode:`0x${token.evm.bytecode.object}`};
}
const fixture = testToken();
const portProbe = createServer();
await new Promise((done,fail)=>portProbe.once("error",fail).listen(0,"127.0.0.1",done));
const port = portProbe.address().port;
await new Promise(done=>portProbe.close(done));
const rpc = `http://127.0.0.1:${port}`, chainId = randomInt(3133700,3233700);
const child=spawn(process.env.KOVA_ANVIL || "anvil",["--host","127.0.0.1","--port",String(port),"--chain-id",String(chainId),"--hardfork","shanghai","--accounts","0","--silent"],{stdio:"ignore",windowsHide:true});
let startupError;
child.on("error",reason=>{startupError=reason;});
process.on("exit",()=>child.kill());
async function run() {
  const chain=defineChain({id:chainId,name:"Kova disposable test",nativeCurrency:{name:"Test gas",symbol:"GAS",decimals:18},rpcUrls:{default:{http:[rpc]}}});
  const options={chain,transport:http(rpc,{retryCount:0}),pollingInterval:70,cacheTime:0};
  const client=createPublicClient(options), test=createTestClient({...options,mode:"anvil"});
  let ready=false;
  for(let attempt=0;attempt<80;attempt++) { if(startupError || child.exitCode!==null) break; try { ready=(await client.getChainId())===chainId; } catch {} if(ready) break; await delay(100); }
  assert(ready,"The disposable chain did not start. Set KOVA_ANVIL to an Anvil executable.");
  const [operatorKey,relayerKey,signerKey,payerKey,senderKey,recipientKey,merchantKey,treasuryKey]=Array.from({length:8},()=>generatePrivateKey());
  const [operator,relayer,signer,payer,sender,recipient,merchant,treasury]=[operatorKey,relayerKey,signerKey,payerKey,senderKey,recipientKey,merchantKey,treasuryKey].map(key=>privateKeyToAccount(key));
  const operatorWallet=createWalletClient({...options,account:operator});
  for(const account of [operator,treasury]) await test.setBalance({address:account.address,value:parseEther("5")});
  async function confirmed(hash) { const receipt=await client.waitForTransactionReceipt({hash}); assert.equal(receipt.status,"success"); return receipt; }
  async function deploy(contract,args) { const receipt=await confirmed(await operatorWallet.deployContract({abi:contract.abi,bytecode:contract.bytecode,args})); assert(receipt.contractAddress); return receipt.contractAddress; }
  const registryArt=artifact("KovaRegistry"), checkoutArt=artifact("KovaCheckout"), transferArt=artifact("KovaLinkDrop");
  const token=await deploy(fixture,[payer.address,sender.address]), registry=await deploy(registryArt,[operator.address]);
  const checkout=await deploy(checkoutArt,[token,registry,treasury.address,signer.address,50n]), transfer=await deploy(transferArt,[token]);
  await confirmed(await operatorWallet.writeContract({address:transfer,abi:transferArt.abi,functionName:"setClaimRelayer",args:[relayer.address]}));
  const handle="local_coffee", handleHash=keccak256(toHex(handle));
  const writeRegistry=async(functionName,args)=>confirmed(await operatorWallet.writeContract({address:registry,abi:registryArt.abi,functionName,args}));
  await writeRegistry("register",[handleHash,merchant.address,handle,"Local Coffee",""]);
  const keys=ml_dsa65.keygen();
  Object.assign(process.env,{NEXT_PUBLIC_RPC_URL:rpc,NEXT_PUBLIC_CHAIN_ID:String(chainId),NEXT_PUBLIC_TUSD8_ADDRESS:token,NEXT_PUBLIC_REGISTRY_ADDRESS:registry,NEXT_PUBLIC_CHECKOUT_ADDRESS:checkout,NEXT_PUBLIC_LINKDROP_ADDRESS:transfer,NEXT_PUBLIC_QUOTE_SIGNER_ADDRESS:signer.address,NEXT_PUBLIC_DEPLOY_BLOCK:"0",RELAYER_PRIVATE_KEY:relayerKey,QUOTE_SIGNER_PRIVATE_KEY:signerKey,PQC_KEY_ID:"disposable-test",PQC_PUBLIC_KEY_BASE64:Buffer.from(keys.publicKey).toString("base64"),PQC_SECRET_KEY_BASE64:Buffer.from(keys.secretKey).toString("base64")});
  const balance=address=>client.readContract({address:token,abi:fixture.abi,functionName:"balanceOf",args:[address]});
  const load=createJiti(fileURLToPath(import.meta.url),{alias:{"@":root},cache:false});
  const typed=load(resolve(root,"lib/quote.ts")), links=load(resolve(root,"lib/workspace.ts"));
  async function legacyTransfer() {
    const dropId=toHex(randomBytes(32)), secret=toHex(randomBytes(32)), secretHash=typed.linkDropSecretHash(secret);
    const expiresAt=Math.floor(Date.now()/1000)+900, amount=20_000_000n;
    const auth=await sender.signTypedData({domain:typed.tusd8Domain(),types:typed.receiveWithAuthorizationTypes,primaryType:"ReceiveWithAuthorization",message:{from:sender.address,to:transfer,value:amount,validAfter:0n,validBefore:BigInt(expiresAt),nonce:typed.linkDropCreateNonce(dropId)}});
    const {v,r,s}=typed.splitSignature(auth);
    await confirmed(await operatorWallet.writeContract({address:transfer,abi:transferArt.abi,functionName:"createWithAuthorization",args:[dropId,sender.address,amount,BigInt(expiresAt),secretHash,0n,BigInt(expiresAt),v,r,s],type:"legacy"}));
    return {dropId,secret,expiresAt};
  }
  const topUp={reader:client,chainId,checkout,token,relayer:relayer.address,target:parseEther("0.02")};
  const treasuryWallet=createWalletClient({...options,account:treasury});
  async function fundSponsor() {return fundCheckoutGas({...topUp,wallet:treasuryWallet});}
  if(process.argv.includes("--browser") || process.argv.includes("--capture-demo")) {
    await fundSponsor();
    const {checkWalletFlows}=await import("./check-wallet-flows.mjs");
    const capture=process.argv.includes("--capture-demo") ? (await import("../demo/capture.mjs")).capture : undefined;
    return checkWalletFlows({root,chain,client,test,operator,operatorWallet,payer,sender,recipient,treasury,relayer,registry,checkout,token,transfer,balance,writeRegistry,legacyTransfer,fundSponsor},capture);
  }
  async function route(path,{params={},query="",body,status=200}={}) {
    const method=body===undefined?"GET":"POST", handler=load(resolve(root,`app/api/${path}/route.ts`))[method];
    const url=path.replace(/\[(\w+)\]/g,(_,key)=>params[key]);
    const response=await handler(new Request(`${rpc}/api/${url}${query}`,{method,...(body===undefined?{}:{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})}),{params:Promise.resolve(params)});
    assert.equal(response.status,status,`${method} ${path}: expected ${status}, got ${response.status}`);
    return response.json();
  }
  const requestBill={handle,amountNgn:"15000"};
  assert.equal((await route("health",{status:503})).sponsorshipAvailable,false);
  await route("quote",{body:requestBill,status:403}); await writeRegistry("verify",[handleHash,true]);
  assert.match((await route("quote",{body:requestBill,status:503})).error,/treasury/);
  assert.equal((await route("relay/pay",{status:503})).available,false);
  assert.equal((await fundCheckoutGas(topUp)).amount,topUp.target);
  await assert.rejects(fundCheckoutGas({...topUp,wallet:operatorWallet}),/treasury wallet/);
  const funded=await fundSponsor();assert.equal((await client.getTransaction({hash:funded.hash})).from.toLowerCase(),treasury.address.toLowerCase());
  assert.equal((await fundSponsor()).amount,0n);assert.equal((await route("health")).ok,true);
  const originalFetch=globalThis.fetch;
  let feedResponse=new Response(null,{status:503}), quoted;
  globalThis.fetch=(input,options)=>String(input)==="https://open.er-api.com/v6/latest/USD" ? Promise.resolve(feedResponse.clone()) : originalFetch(input,options);
  try {
    await route("quote",{body:requestBill,status:503});
    const observation=Math.floor(Date.now()/1000);
    const feed={result:"success",base_code:"USD",rates:{NGN:1500},time_last_update_unix:observation};
    feedResponse=Response.json({...feed,time_last_update_unix:observation-3*86400});
    await route("quote",{body:requestBill,status:503});
    feedResponse=Response.json({...feed,base_code:"EUR"}); await route("quote",{body:requestBill,status:503});
    feedResponse=Response.json(feed); quoted=await route("quote",{body:requestBill});
    assert.equal(quoted.fx.observedAt,new Date(observation*1000).toISOString()); assert.equal(quoted.fx.source,"ExchangeRate-API");
  } finally {globalThis.fetch=originalFetch;}
  const {quote,quoteSignature}=quoted;
  assert.equal(await typed.verifyQuote(quoted),true); assert.equal(quoted.feeBps,50);
  const url=new URL(links.billPath(quoted),rpc); assert.equal(links.readBill(quote.orderId,url.hash.slice(1)).quote.amount,"10000000");
  const signature=await payer.signTypedData({domain:typed.tusd8Domain(),types:typed.receiveWithAuthorizationTypes,primaryType:"ReceiveWithAuthorization",message:{from:payer.address,to:checkout,value:BigInt(quote.amount),validAfter:0n,validBefore:BigInt(quote.expiresAt),nonce:typed.orderNonce(quote.orderId)}});
  const payment={quote,quoteSignature,payer:payer.address,validAfter:"0",validBefore:quote.expiresAt,...typed.splitSignature(signature)};
  assert.deepEqual((await route("merchants/[handle]/payments",{params:{handle}})).payments,[]);
  await test.setBalance({address:relayer.address,value:1n});
  assert.match((await route("relay/pay",{body:payment,status:503})).error,/treasury/);
  assert.equal((await route("orders/[id]",{params:{id:quote.orderId}})).paid,false);
  await fundSponsor();const gasBefore=await client.getBalance({address:relayer.address});
  const payerGasBefore=await client.getBalance({address:payer.address});
  const {hash}=await route("relay/pay",{body:payment});
  const gasReceipt=await client.getTransactionReceipt({hash});assert.equal(gasReceipt.from.toLowerCase(),relayer.address.toLowerCase());
  assert.equal(gasBefore-await client.getBalance({address:relayer.address}),gasReceipt.gasUsed*gasReceipt.effectiveGasPrice);
  assert.equal(await client.getBalance({address:payer.address}),0n);
  console.log("PASS: treasury top-up, sponsor outage, exact relayer gas debit and zero native gas from bill payer");
  assert.equal(await balance(merchant.address),9_950_000n); assert.equal(await balance(treasury.address),50_000n); assert.equal(await balance(payer.address),90_000_000n);
  assert.equal((await route("orders/[id]",{params:{id:quote.orderId}})).paid,true);
  await route("relay/pay",{body:payment,status:409});
  const {payments}=await route("merchants/[handle]/payments",{params:{handle}}); assert.equal(payments[0]?.txHash,hash);
  await route("receipt",{query:"?orderId=invalid",status:400});
  const {sealed,onchain}=await route("receipt",{query:`?tx=${hash}&fx=${Buffer.from(JSON.stringify(quoted.fx)).toString("base64url")}`});
  assert(onchain.fxMatched); assert.equal(sealed.receipt.net,"9.95"); assert.equal((await route("receipt",{query:`?orderId=${quote.orderId}`})).sealed.receipt.txHash,hash);
  assert((await route("receipt/verify",{body:{sealed}})).valid); assert(!(await route("receipt/verify",{body:{sealed:{...sealed,receipt:{...sealed.receipt,amount:"15"}}}})).valid);
  if(process.argv.includes("--export-proof")) {
    const directory=resolve(root,".cache","local-sale"), issuer=await route("pqc");
    const logs=gasReceipt.logs.filter(log=>log.address.toLowerCase()===checkout.toLowerCase());
    assert.equal(logs.length,1); assert.equal(issuer.publicKey,sealed.publicKey);
    const record={network:"disposable-anvil",chainId,rateFixture:"1500 NGN per test dollar",issuer:{algorithm:issuer.algorithm,keyId:issuer.keyId,publicKey:issuer.publicKey},
      txHash:hash,blockNumber:Number(gasReceipt.blockNumber),blockHash:gasReceipt.blockHash,status:gasReceipt.status,checkout:gasReceipt.to,relayer:gasReceipt.from,
      event:{address:logs[0].address,topics:logs[0].topics,data:logs[0].data},gasUsed:String(gasReceipt.gasUsed),effectiveGasPriceWei:String(gasReceipt.effectiveGasPrice),
      relayerDebitWei:String(gasBefore-await client.getBalance({address:relayer.address})),payerGasBeforeWei:String(payerGasBefore),payerGasAfterWei:String(await client.getBalance({address:payer.address}))};
    mkdirSync(directory,{recursive:true});
    for(const [name,contents] of [["receipt",sealed],["run",record]]) writeFileSync(resolve(directory,`${name}.json`),JSON.stringify(contents,null,2)+"\n");
    console.log("Exported the signed local receipt and public run record to .cache/local-sale/.");
  }
  console.log("PASS: verified merchant, signed checkout, 9.95 net + 0.05 fee, activity, receipt by transaction and order, original and changed seals");
  async function createTransfer() {
    await route("linkdrops/prepare",{body:{},status:410});await route("linkdrops",{body:{},status:410});
    const prepared=await legacyTransfer();
    const publicState=await route("linkdrops/[id]",{params:{id:prepared.dropId}}); assert.equal(publicState.status,"claimable"); assert(!JSON.stringify(publicState).includes(prepared.secret));
    return prepared;
  }
  const first=await createTransfer(), params={id:first.dropId};
  const intent=await route("linkdrops/[id]/claim-intent",{params,body:{recipient:recipient.address}});
  const claim={recipient:recipient.address,validUntil:intent.validUntil,secret:first.secret,signature:await recipient.signTypedData(intent.typedData)};
  await route("linkdrops/[id]/claim",{params,body:claim}); assert.equal(await balance(recipient.address),20_000_000n); assert.equal(await balance(transfer),0n);
  assert.equal((await route("linkdrops/[id]",{params})).status,"claimed");
  const second=await createTransfer(); assert.equal(await balance(sender.address),60_000_000n);
  const future=BigInt(second.expiresAt+2); await test.setNextBlockTimestamp({timestamp:future}); await test.mine({blocks:1});
  mock.timers.enable({apis:["Date"],now:Number(future)*1000});
  try {
    const validUntil=future+600n;
    const refund=await sender.signTypedData({domain:typed.linkDropDomain(),types:typed.refundTypes,primaryType:"Refund",message:{dropId:second.dropId,validUntil}});
    await route("linkdrops/[id]/refund",{params:{id:second.dropId},body:{validUntil:String(validUntil),signature:refund}});
    assert.equal((await route("linkdrops/[id]",{params:{id:second.dropId}})).status,"refunded");
  } finally { mock.timers.reset(); }
  assert.equal(await balance(sender.address),80_000_000n); assert.equal(await balance(transfer),0n);
  for(const account of [payer,sender,recipient]) assert.equal(await client.getBalance({address:account.address}),0n);
  console.log("PASS: escrow, recipient-signed claim, expired sender-signed refund, zero user gas. No Aevum connection or project keys used.");
}
try { await run(); } finally { child.kill(); }
