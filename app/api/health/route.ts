import { NextResponse } from "next/server";
import { formatEther } from "viem";
import {
  CHAIN_ID,
  CHECKOUT_ADDRESS,
  QUOTE_SIGNER_ADDRESS,
  REGISTRY_ADDRESS,
  TUSD8_ADDRESS,
  isConfigured,
  publicClient,
} from "@/lib/chain";
import { getTokenBalance, relayerAccount } from "@/lib/server/chain";
import { getPqcKeyId } from "@/lib/server/pqc";
import { billSponsor } from "@/lib/server/sponsorship";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET() {
  const headers={"Cache-Control":"no-store"};
  if (!isConfigured) return NextResponse.json({ok:false,chainId:CHAIN_ID,reason:"contracts_not_configured"},{status:503,headers});
  try {
    const [networkId, codes, blockNumber, relayer, sponsor] = await Promise.all([
      publicClient.getChainId(),
      Promise.all([TUSD8_ADDRESS,REGISTRY_ADDRESS,CHECKOUT_ADDRESS].map(address=>publicClient.getBytecode({address}))),
      publicClient.getBlockNumber().catch(() => null),
      (async () => {
        try {
          const account = relayerAccount();
          const [gas, usd] = await Promise.all([
            publicClient.getBalance({ address: account.address }),
            getTokenBalance(account.address),
          ]);
          return { address: account.address, gas: formatEther(gas), usd: usd.toString() };
        } catch {
          return null;
        }
      })(),billSponsor(),
    ]);

    const codePresent=codes.every(code=>code && code!=="0x");
    const signingConfigured=Boolean(process.env.QUOTE_SIGNER_PRIVATE_KEY && process.env.PQC_PUBLIC_KEY_BASE64 && process.env.PQC_SECRET_KEY_BASE64);
    const ok=networkId===CHAIN_ID && codePresent && blockNumber!==null && !!relayer && !!sponsor && signingConfigured;
    return NextResponse.json({
      ok, networkId, codePresent, signingConfigured, sponsorshipAvailable:!!sponsor,
      chainId: CHAIN_ID,
      blockNumber: blockNumber === null ? null : Number(blockNumber),
      relayer,
      contracts: {
        tusd8: TUSD8_ADDRESS,
        registry: REGISTRY_ADDRESS,
        checkout: CHECKOUT_ADDRESS,
        quoteSigner: QUOTE_SIGNER_ADDRESS,
      },
      pqc: { algorithm: "ML-DSA-65", keyId: getPqcKeyId() },
    },{status:ok?200:503,headers});
  } catch {
    return NextResponse.json(
      { ok:false,chainId:CHAIN_ID,reason:"network_check_unavailable" },
      { status:503,headers },
    );
  }
}
