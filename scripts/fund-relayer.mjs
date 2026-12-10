import { formatEther, parseEther } from "viem";
import { aevum, readClient, signerClient, TUSD8_ADDRESS } from "./aevum.mjs";
import { fundCheckoutGas } from "./treasury-gas.mjs";

async function main() {
  const args=process.argv.slice(2);
  if (args.some(arg=>arg!=="--send")) throw new Error("Use npm run treasury:gas to preview, or append -- --send to fund.");
  if (Number(process.env.NEXT_PUBLIC_CHAIN_ID || 44005)!==44005) throw new Error("Only Aevum testnet is supported.");
  const key=process.env.RELAYER_PRIVATE_KEY;
  const relayer=key ? signerClient(key).account.address : process.env.RELAYER_ADDRESS;
  if (process.env.RELAYER_ADDRESS && relayer?.toLowerCase()!==process.env.RELAYER_ADDRESS.toLowerCase()) throw new Error("Relayer address does not match its signing wallet.");
  const options={reader:readClient(),chainId:aevum.id,checkout:process.env.NEXT_PUBLIC_CHECKOUT_ADDRESS,token:TUSD8_ADDRESS,relayer,target:parseEther(process.env.RELAYER_GAS_TARGET || "0.02")};
  const plan=await fundCheckoutGas(options);
  console.log(`Treasury: ${plan.treasury}\nRelayer: ${plan.relayer}\nRelayer balance: ${formatEther(plan.balance)} tQDAY\nTop-up to target: ${formatEther(plan.amount)} tQDAY`);
  if (!plan.amount) return;
  if (!args.includes("--send")) { console.log("Preview only. Send this amount from the treasury wallet, or use --send if the operator controls the treasury."); return; }
  if (!process.env.OPERATOR_PRIVATE_KEY) throw new Error("No operator signer configured. Send the top-up using the treasury wallet instead.");
  const result=await fundCheckoutGas({...options,wallet:signerClient(process.env.OPERATOR_PRIVATE_KEY).client});
  console.log(result.hash ? `Confirmed treasury top-up: ${result.hash}` : "Already funded.");
}

main().catch(error=>{console.error(error.shortMessage || error.message);process.exitCode=1;});
