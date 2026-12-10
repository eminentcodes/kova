import { isAddress, parseAbi, parseEther, zeroAddress } from "viem";

const checkoutAbi = parseAbi(["function treasury() view returns (address)","function token() view returns (address)"]);

export async function fundCheckoutGas({reader,chainId,checkout,token,relayer,target,wallet}) {
  if (await reader.getChainId() !== chainId) throw new Error("Wrong network. No funds sent.");
  if (![checkout,token,relayer].every(address=>isAddress(address) && address.toLowerCase()!==zeroAddress)) throw new Error("Missing checkout, token or relayer address.");
  if (target<=0n || target>parseEther("1")) throw new Error("Choose a relayer target above zero and at most 1 tQDAY.");
  const read = functionName=>reader.readContract({address:checkout,abi:checkoutAbi,functionName});
  const [treasury,asset,balance] = await Promise.all([read("treasury"),read("token"),reader.getBalance({address:relayer,blockTag:"pending"})]);
  if (asset.toLowerCase()!==token.toLowerCase()) throw new Error("Unexpected checkout token. No funds sent.");
  const amount = target>balance ? target-balance : 0n;
  const plan = {treasury,relayer,balance,amount};
  if (!wallet || !amount) return plan;
  if (wallet.account.address.toLowerCase()!==treasury.toLowerCase()) throw new Error("Use the checkout treasury wallet to fund the relayer. No funds sent.");
  if (treasury.toLowerCase()===relayer.toLowerCase()) throw new Error("The treasury is the relayer. Fund that address directly.");
  const transfer = {account:wallet.account,to:relayer,value:amount};
  const [gas,gasPrice,available] = await Promise.all([reader.estimateGas(transfer),reader.getGasPrice(),reader.getBalance({address:treasury,blockTag:"pending"})]);
  if (available<amount+gas*gasPrice) throw new Error("The treasury needs more native gas for this top-up.");
  const hash = await wallet.sendTransaction({...transfer,gas,gasPrice,type:"legacy"});
  const receipt = await reader.waitForTransactionReceipt({hash});
  if (receipt.status!=="success") throw new Error(`Treasury top-up reverted: ${hash}`);
  return {...plan,hash};
}
