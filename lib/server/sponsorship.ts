import { isConfigured, publicClient } from "../chain";
import { relayerAccount } from "./chain";
import { dailyBudget } from "./limits";

export const sponsorUnavailable = "Kova’s treasury cannot cover the network fee right now. Try again later; you do not need to add tQDAY to your wallet.";
const billGasReserve = 250_000n;

export async function billSponsor() {
  if (!isConfigured || !dailyBudget(Number(process.env.RELAYER_DAILY_TX_LIMIT || 500))) return null;
  try {
    const account = relayerAccount();
    const [balance, gasPrice] = await Promise.all([
      publicClient.getBalance({address:account.address, blockTag:"pending"}),
      publicClient.getGasPrice(),
    ]);
    return balance > 0n && balance >= billGasReserve * gasPrice ? {account,balance,gasPrice} : null;
  } catch { return null; }
}
