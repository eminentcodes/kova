import { formatUnits, parseAbi, parseUnits } from "viem";
import { TUSD8_ADDRESS, readClient, signerClient } from "./aevum.mjs";

const operatorKey = process.env.OPERATOR_PRIVATE_KEY;
const funderKey = process.env.DEMO_FUNDER_PRIVATE_KEY || operatorKey;
if (!operatorKey || !funderKey) {
  console.error("Missing OPERATOR_PRIVATE_KEY. Run: npm run keys");
  process.exit(1);
}

const target = parseUnits(process.env.DEMO_FUND_AMOUNT || "100", 6);
const publicClient = readClient();
const { account: funder, client: funderWallet } = signerClient(funderKey);
const erc20 = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function transfer(address,uint256) returns (bool)",
]);

const funderBalance = await publicClient.readContract({
  address: TUSD8_ADDRESS,
  abi: erc20,
  functionName: "balanceOf",
  args: [funder.address],
});

const recipients = [
  ["payer", process.env.DEMO_PAYER_ADDRESS],
].filter(([, address]) => address);

const needed = target * BigInt(recipients.length);
console.log(`tUSD8 funder: ${funder.address}`);
console.log(`Balance: ${formatUnits(funderBalance, 6)} tUSD8`);
console.log(`Needed:  ${formatUnits(needed, 6)} tUSD8`);
if (funderBalance < needed) {
  console.error("The funder does not have enough tUSD8.");
  console.error(`Send tUSD8 to ${funder.address} from the QDay faucet, then rerun.`);
  process.exit(1);
}

for (const [label, address] of recipients) {
  const balance = await publicClient.readContract({
    address: TUSD8_ADDRESS,
    abi: erc20,
    functionName: "balanceOf",
    args: [address],
  });
  if (balance >= target) {
    console.log(`${label}: ${address} already has ${formatUnits(balance, 6)} tUSD8`);
    continue;
  }
  const amount = target - balance;
  const hash = await funderWallet.writeContract({
    account: funder,
    address: TUSD8_ADDRESS,
    abi: erc20,
    functionName: "transfer",
    args: [address, amount],
    type: "legacy",
  });
  console.log(`${label}: ${address} +${formatUnits(amount, 6)} tUSD8 (${hash})`);
  await publicClient.waitForTransactionReceipt({ hash });
}

console.log("");
for (const [label, address] of recipients) {
  const balance = await publicClient.readContract({
    address: TUSD8_ADDRESS,
    abi: erc20,
    functionName: "balanceOf",
    args: [address],
  });
  console.log(`${label}: ${formatUnits(balance, 6)} tUSD8 at ${address}`);
}
console.log("");
console.log("Run: npm run smoke");
