"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createWalletClient, custom, type Address, type Hex } from "viem";
import { aevum, CHAIN_ID } from "@/lib/chain";

type EthereumProvider = {
  request: (args: { method: string; params?: unknown[] | object }) => Promise<unknown>;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
};

type WalletContextValue = {
  address?: Address;
  chainId?: number;
  connecting: boolean;
  error?: string;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchNetwork: () => Promise<void>;
  signTypedData: (args: Record<string, unknown>) => Promise<Hex>;
  writeContract: (args: Record<string, unknown>) => Promise<Hex>;
  isCorrectChain: boolean;
};

const WalletContext = createContext<WalletContextValue | null>(null);

function provider(): EthereumProvider | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { ethereum?: EthereumProvider }).ethereum;
}

const chainHex = `0x${CHAIN_ID.toString(16)}`;

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<Address>();
  const [chainId, setChainId] = useState<number>();
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string>();

  const refresh = useCallback(async () => {
    const ethereum = provider();
    if (!ethereum) return;
    try {
      const accounts = (await ethereum.request({ method: "eth_accounts" })) as string[];
      setAddress(accounts[0] as Address | undefined);
      const current = (await ethereum.request({ method: "eth_chainId" })) as string;
      setChainId(Number(current));
    } catch {
      // The wallet may be locked. Keep the disconnected state.
    }
  }, []);

  useEffect(() => {
    refresh();
    const ethereum = provider();
    if (!ethereum?.on) return;
    const onAccounts = (...args: unknown[]) => {
      const accounts = args[0] as string[];
      setAddress(accounts?.[0] as Address | undefined);
    };
    const onChain = (...args: unknown[]) => setChainId(Number(args[0]));
    ethereum.on("accountsChanged", onAccounts);
    ethereum.on("chainChanged", onChain);
    return () => {
      ethereum.removeListener?.("accountsChanged", onAccounts);
      ethereum.removeListener?.("chainChanged", onChain);
    };
  }, [refresh]);

  const addAevum = useCallback(async () => {
    const ethereum = provider();
    if (!ethereum) throw new Error("No browser wallet found. Install MetaMask or Rabby.");
    await ethereum.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: chainHex,
          chainName: "QDay Aevum Testnet",
          nativeCurrency: { name: "Test QDAY", symbol: "tQDAY", decimals: 18 },
          rpcUrls: [aevum.rpcUrls.default.http[0]],
          blockExplorerUrls: ["https://explorer-test.qday.info"],
        },
      ],
    });
    if (Number(await ethereum.request({ method: "eth_chainId" })) !== CHAIN_ID) {
      await ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: chainHex }] });
    }
    setChainId(Number(await ethereum.request({ method: "eth_chainId" })));
  }, []);

  const switchNetwork = useCallback(async () => {
    const ethereum = provider();
    if (!ethereum) throw new Error("No browser wallet found. Install MetaMask or Rabby.");
    try {
      await ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: chainHex }],
      });
      setChainId(CHAIN_ID);
    } catch (switchError) {
      const code = (switchError as { code?: number }).code;
      if (code === 4902 || code === -32603) {
        await addAevum();
        return;
      }
      throw switchError;
    }
  }, [addAevum]);

  const connect = useCallback(async () => {
    setError(undefined);
    const ethereum = provider();
    if (!ethereum) {
      setError("No browser wallet found. Install MetaMask or Rabby.");
      return;
    }
    setConnecting(true);
    try {
      const accounts = (await ethereum.request({ method: "eth_requestAccounts" })) as string[];
      setAddress(accounts[0] as Address);
      const current = Number(await ethereum.request({ method: "eth_chainId" }));
      setChainId(current);
      if (current !== CHAIN_ID) {
        try {
          await switchNetwork();
        } catch {
          setError("Connected. Switch to QDay Aevum Testnet to continue.");
        }
      }
    } catch (connectError) {
      const message = (connectError as { message?: string }).message || "Wallet connection was rejected.";
      setError(message);
    } finally {
      setConnecting(false);
    }
  }, [switchNetwork]);

  const disconnect = useCallback(() => {
    setAddress(undefined);
    setError(undefined);
  }, []);

  const walletClient = useMemo(() => {
    const ethereum = provider();
    if (!ethereum || !address) return undefined;
    return createWalletClient({
      account: address,
      chain: aevum,
      transport: custom(ethereum),
    });
  }, [address]);

  const signTypedData = useCallback(
    async (args: Record<string, unknown>) => {
      if (!walletClient || !address) throw new Error("Connect a wallet first.");
      if (await walletClient.getChainId() !== CHAIN_ID) throw new Error("Switch to QDay Aevum before signing.");
      return walletClient.signTypedData({
        ...(args as Parameters<typeof walletClient.signTypedData>[0]),
        account: address,
      });
    },
    [address, walletClient],
  );

  const writeContract = useCallback(
    async (args: Record<string, unknown>) => {
      if (!walletClient || !address) throw new Error("Connect a wallet first.");
      return walletClient.writeContract({
        account: address,
        chain: aevum,
        ...(args as Parameters<typeof walletClient.writeContract>[0]),
      });
    },
    [address, walletClient],
  );

  const value = useMemo<WalletContextValue>(
    () => ({
      address,
      chainId,
      connecting,
      error,
      connect,
      disconnect,
      switchNetwork,
      signTypedData,
      writeContract,
      isCorrectChain: chainId === CHAIN_ID,
    }),
    [address, chainId, connecting, connect, disconnect, error, signTypedData, switchNetwork, writeContract],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const context = useContext(WalletContext);
  if (!context) throw new Error("useWallet must be used inside WalletProvider");
  return context;
}
