"use client";

/**
 * Plain EIP-1193 helpers for BNB Chain: wallet discovery (EIP-6963), switching to BSC, signing
 * (personal_sign) and sending calls one after another (each confirmed before the next, so an
 * approval lands before the call that uses it).
 */

export interface Eip1193 {
  request: (args: { method: string; params?: unknown[] | object }) => Promise<unknown>;
}

export interface InjectedWallet {
  id: string;
  name: string;
  icon: string | null;
  provider: Eip1193;
}

/** A call the Orvyn API returns for the wallet to send: `value` is wei as a decimal string. */
export interface UnsignedCall {
  to: string;
  data: string;
  value: string;
}

export const BSC_CHAIN_ID = 56;
const BSC_HEX = "0x38";

export const connectorNames = "MetaMask, Binance Wallet, Trust Wallet or OKX Wallet";

const BSC_PARAMS = {
  chainId: BSC_HEX,
  chainName: "BNB Smart Chain",
  nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
  rpcUrls: ["https://bsc-dataseed.binance.org"],
  blockExplorerUrls: ["https://bscscan.com"],
};

/** EIP-6963 wallets as they announce themselves (plus window.ethereum as a fallback). */
export function discoverWallets(onChange: (wallets: InjectedWallet[]) => void) {
  if (typeof window === "undefined") return () => undefined;
  const found = new Map<string, InjectedWallet>();
  const publish = () => onChange([...found.values()]);
  const onAnnounce = (event: Event) => {
    const detail = (event as CustomEvent<{ info: { uuid: string; name: string; icon?: string; rdns?: string }; provider: Eip1193 }>).detail;
    if (!detail?.provider || !detail.info) return;
    found.set(detail.info.rdns ?? detail.info.uuid, { id: detail.info.uuid, name: detail.info.name, icon: detail.info.icon ?? null, provider: detail.provider });
    publish();
  };
  window.addEventListener("eip6963:announceProvider", onAnnounce);
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  // Wallets that only inject window.ethereum.
  const timer = setTimeout(() => {
    const legacy = (window as { ethereum?: Eip1193 & { isMetaMask?: boolean } }).ethereum;
    if (found.size === 0 && legacy) {
      found.set("injected", { id: "injected", name: legacy.isMetaMask ? "MetaMask" : "Browser wallet", icon: null, provider: legacy });
      publish();
    }
  }, 400);
  return () => {
    window.removeEventListener("eip6963:announceProvider", onAnnounce);
    clearTimeout(timer);
  };
}

/** Make sure the wallet is on BNB Chain, adding the network if it doesn't know it. */
export async function ensureBsc(provider: Eip1193) {
  const current = String(await provider.request({ method: "eth_chainId" }).catch(() => ""));
  if (current.toLowerCase() === BSC_HEX) return;
  try {
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: BSC_HEX }] });
  } catch (error) {
    if ((error as { code?: number }).code !== 4902) throw friendly(error);
    await provider.request({ method: "wallet_addEthereumChain", params: [BSC_PARAMS] }).catch((e) => {
      throw friendly(e);
    });
  }
}

const toHexUtf8 = (text: string) => `0x${Array.from(new TextEncoder().encode(text), (b) => b.toString(16).padStart(2, "0")).join("")}`;

/** EIP-191 personal_sign of `message` by `address`. */
export async function signWith(provider: Eip1193, address: string, message: string) {
  try {
    return (await provider.request({ method: "personal_sign", params: [toHexUtf8(message), address] })) as `0x${string}`;
  } catch (error) {
    throw friendly(error);
  }
}

const toHexWei = (wei: string) => `0x${BigInt(wei || "0").toString(16)}`;

async function waitForReceipt(provider: Eip1193, hash: string, timeoutMs = 120_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const receipt = (await provider.request({ method: "eth_getTransactionReceipt", params: [hash] }).catch(() => null)) as { status?: string } | null;
    if (receipt?.status) {
      if (receipt.status !== "0x1") throw new Error(`The transaction failed on chain (${hash}).`);
      return;
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`Still waiting for ${hash} to confirm. Check your wallet's activity.`);
}

/** Send calls in order from `from`, waiting for each to confirm. Resolves to their hashes. */
export async function sendCallsWith(provider: Eip1193, from: string, calls: UnsignedCall[]) {
  const hashes: string[] = [];
  for (const call of calls) {
    let hash: string;
    try {
      hash = (await provider.request({
        method: "eth_sendTransaction",
        params: [{ from, to: call.to, data: call.data && call.data !== "0x" ? call.data : undefined, value: toHexWei(call.value) }],
      })) as string;
    } catch (error) {
      throw friendly(error);
    }
    await waitForReceipt(provider, hash);
    hashes.push(hash);
  }
  return hashes;
}

/** Wallet errors people can read (rejections especially). */
export function friendly(error: unknown) {
  const e = error as { code?: number; message?: string; shortMessage?: string };
  if (e?.code === 4001) return new Error("You rejected the request in your wallet.");
  if (e?.code === -32002) return new Error("Your wallet already has a pending request. Open it to continue.");
  return new Error(e?.shortMessage ?? e?.message ?? "The wallet request failed.");
}
