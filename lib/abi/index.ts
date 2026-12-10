import type { Abi } from "viem";
import registryArtifact from "./KovaRegistry.json";
import checkoutArtifact from "./KovaCheckout.json";
import linkDropArtifact from "./KovaLinkDrop.json";

export const registryAbi = registryArtifact.abi as Abi;
export const checkoutAbi = checkoutArtifact.abi as Abi;
export const linkDropAbi = linkDropArtifact.abi as Abi;