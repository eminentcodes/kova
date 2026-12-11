import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createPublicClient, encodeDeployData, getAddress, http, keccak256 } from "viem";

const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),"utf8"));
const deployment=json("../deployments/aevum.json");
const client=createPublicClient({transport:http(deployment.rpc,{timeout:30000,retryCount:1})});
assert.equal(deployment.chainId,44005); assert.equal(await client.getChainId(),deployment.chainId);
const contracts=[
  ["registry","KovaRegistry",[deployment.deployer]],
  ["checkout","KovaCheckout",[deployment.tusd8,deployment.registry,deployment.treasury,deployment.quoteSigner,50n]],
];
for(const [role,name,args] of contracts) {
  const address=deployment[role], {hash,block}=deployment.transactions[role], {abi,bytecode}=json(`../lib/abi/${name}.json`);
  const [receipt,tx,code,owner]=await Promise.all([client.getTransactionReceipt({hash}),client.getTransaction({hash}),client.getCode({address}),client.readContract({address,abi,functionName:"owner"})]);
  assert.equal(receipt.status,"success"); assert.equal(receipt.blockNumber,BigInt(block)); assert.equal(tx.to,null);
  assert.equal(getAddress(receipt.from),getAddress(deployment.deployer)); assert.equal(getAddress(receipt.contractAddress),getAddress(address));
  assert.equal(keccak256(tx.input),keccak256(encodeDeployData({abi,bytecode,args})),`${name} creation input mismatch`);
  assert(code && code!=="0x",`${name} has no runtime code`); assert.equal(getAddress(owner),getAddress(deployment.deployer));
  console.log(`${name}: ${address}, block ${block}, runtime keccak256 ${keccak256(code)}`);
}
const {abi}=json("../lib/abi/KovaCheckout.json");
for(const [method,expected] of Object.entries({token:deployment.tusd8,registry:deployment.registry,treasury:deployment.treasury,quoteSigner:deployment.quoteSigner,feeBps:50n,paused:false})) {
  const value=await client.readContract({address:deployment.checkout,abi,functionName:method});
  if(typeof expected==="string") assert.equal(getAddress(value),getAddress(expected),method); else assert.equal(value,expected,method);
}
console.log("PASS: both Aevum creation transactions, deployment inputs, runtime presence and current checkout settings. No transaction sent.");
