"use client";

/**
 * Who's signed in, and their wallet (BNB Chain, unless a call says otherwise). Two ways in:
 *  - Email, X or Telegram (Privy): the person gets an embedded EVM wallet they hold. Privy's
 *    identity token signs them in to Orvyn (/api/auth/privy).
 *  - An EVM wallet they already have (MetaMask, Binance Wallet, Trust, OKX…), found through
 *    EIP-6963 (or window.ethereum), or on their phone through WalletConnect (a QR code), signing in
 *    with SIWE (EIP-4361).
 * Both speak EIP-1193, so the rest of the app only sees this interface: sign a message, send BNB,
 * send contract calls in order.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PrivyProvider, useConnectWallet, useIdentityToken, useModalStatus, usePrivy, useWallets } from "@privy-io/react-auth";
import { base, baseSepolia, bsc, mainnet } from "viem/chains";
import { connectorNames, discoverWallets, ensureChain, sendCallsWith, signTypedWith, signWith, type Eip1193, type InjectedWallet, type TypedData, type UnsignedCall } from "./evm";

const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID;
/** Whether Privy (email/social sign-in, embedded wallets, virtual cards) is configured. */
export const PRIVY_ENABLED = Boolean(PRIVY_APP_ID);

export type { TypedData, UnsignedCall } from "./evm";

/** A message the connected wallet signed (EIP-191), e.g. a withdrawal. */
export interface SignedMessage {
  message: string;
  signature: `0x${string}`;
}

interface WalletState {
  /** Account (lowercase 0x address) with a verified Orvyn session. */
  accountId: string | null;
  /** How they signed in: their Orvyn wallet (email / X / Telegram, via Privy) or their own wallet. */
  method: "privy" | "wallet" | null;
  busy: boolean;
  error: string | null;
  /** Opens the sign-in choice (email, X, Telegram, or a wallet). */
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Send BNB (wei, decimal string) from the connected wallet. Resolves to the transaction hash. */
  sendBnb: (to: string, wei: string) => Promise<string>;
  /** Send calls in order (each confirmed before the next), on BNB Chain unless `chainId` says another. Resolves to their hashes. */
  sendCalls: (calls: UnsignedCall[], chainId?: number) => Promise<string[]>;
  /** Sign `message` (EIP-191) with the connected wallet. */
  signMessage: (message: string) => Promise<SignedMessage>;
  /** Sign EIP-712 typed data with the connected wallet (an Aster approval or withdrawal). */
  signTypedData: (typed: TypedData) => Promise<`0x${string}`>;
  /** Connect a wallet on a phone (WalletConnect). It never changes who's signed in. Null when it isn't available. */
  connectPhone: (() => Promise<InjectedWallet>) | null;
}

/** What the Privy side provides (null when Privy isn't configured). */
interface PrivyBridge {
  loggedIn: boolean;
  address: string | null;
  identityToken: string | null;
  open: () => void;
  logout: () => Promise<void>;
  provider: () => Promise<Eip1193>;
  connectPhone: () => Promise<InjectedWallet>;
  /** A connected wallet of the person's own that holds this address, e.g. one connected by QR code before a reload. */
  own: (address: string) => Promise<Eip1193 | null>;
}

const WalletContext = createContext<WalletState | null>(null);

const SERVERS_DOWN = "Orvyn's servers aren't responding, so sign-in can't finish. Your wallet is fine: try again in a moment.";

/** The Orvyn session endpoints. A non-JSON answer means the API is down or unreachable. */
async function authRequest<T = { accountId?: string | null; error?: string }>(path: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { error?: string } }> {
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch {
    throw new Error(SERVERS_DOWN);
  }
  const data = await res.json().catch(() => null);
  if (!data) throw new Error(SERVERS_DOWN);
  return { ok: res.ok, data };
}

/** The EIP-4361 message Orvyn's API checks (statement, chain 56, its nonce, issued now). */
function siweMessage(address: string, nonce: string, statement: string, chainId: number) {
  const { host, origin } = window.location;
  return [
    `${host} wants you to sign in with your Ethereum account:`,
    address,
    "",
    statement,
    "",
    `URI: ${origin}`,
    "Version: 1",
    `Chain ID: ${chainId}`,
    `Nonce: ${nonce}`,
    `Issued At: ${new Date().toISOString()}`,
  ].join("\n");
}

/** `enabled` is false off the app host (landing, agent pages), where nobody signs in. */
export function WalletProvider({ children, enabled = true }: { children: ReactNode; enabled?: boolean }) {
  if (!enabled || !PRIVY_APP_ID) return <CoreWallet enabled={enabled} privy={null}>{children}</CoreWallet>;
  return (
    <PrivyProvider
      appId={PRIVY_APP_ID}
      config={{
        loginMethods: ["email", "twitter", "telegram", "google"],
        embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } },
        defaultChain: bsc,
        // Ethereum and Base to hold, receive and send money. Base is also where Orvyn Virtual Cards
        // spend USDC (Privy cards).
        supportedChains: [bsc, mainnet, base, baseSepolia],
        appearance: { theme: "dark", accentColor: "#8BC8FF", landingHeader: "Sign in to Orvyn" },
      }}
    >
      <PrivySide enabled={enabled}>{children}</PrivySide>
    </PrivyProvider>
  );
}

/** Reads Privy's state and hands it to the wallet as a bridge. */
function PrivySide({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const { ready, authenticated, login, logout } = usePrivy();
  const { wallets } = useWallets();
  const { identityToken } = useIdentityToken();
  const embedded = wallets.find((w) => w.walletClientType === "privy") ?? null;
  const embeddedRef = useRef(embedded);
  embeddedRef.current = embedded;
  const walletsRef = useRef(wallets);
  walletsRef.current = wallets;

  // Connecting a phone wallet: Privy shows the QR code and calls back; closing its window cancels.
  const waiting = useRef<{ done: (w: InjectedWallet) => void; fail: (e: Error) => void } | null>(null);
  const { connectWallet } = useConnectWallet({
    onSuccess: ({ wallet }) => {
      const w = waiting.current;
      waiting.current = null;
      if (!w) return;
      if (wallet.type !== "ethereum") return w.fail(new Error("Choose a wallet that works on BNB Chain."));
      wallet.getEthereumProvider().then(
        (p) => w.done({ id: `phone:${wallet.address}`, name: wallet.meta.name, icon: null, provider: p as unknown as Eip1193 }),
        (e) => w.fail(e as Error),
      );
    },
    onError: () => {
      waiting.current?.fail(new Error("Your phone's wallet didn't connect. Try again."));
      waiting.current = null;
    },
  });
  const { isOpen } = useModalStatus();
  const wasOpen = useRef(false);
  useEffect(() => {
    if (!isOpen && wasOpen.current) {
      // a successful connection closes the window too: let its callback go first
      const w = waiting.current;
      const t = setTimeout(() => {
        if (!w || waiting.current !== w) return;
        waiting.current = null;
        w.fail(new Error("No wallet was connected."));
      }, 1500);
      wasOpen.current = false;
      return () => clearTimeout(t);
    }
    wasOpen.current = isOpen;
  }, [isOpen]);

  const bridge = useMemo<PrivyBridge>(
    () => ({
      loggedIn: ready && authenticated,
      address: embedded?.address?.toLowerCase() ?? null,
      identityToken,
      open: () => login(),
      logout: () => logout(),
      provider: async () => {
        const wallet = embeddedRef.current;
        if (!wallet) throw new Error("Your Orvyn wallet isn't ready yet. Try again in a moment.");
        return (await wallet.getEthereumProvider()) as unknown as Eip1193;
      },
      connectPhone: () =>
        new Promise<InjectedWallet>((done, fail) => {
          waiting.current?.fail(new Error("No wallet was connected."));
          waiting.current = { done, fail };
          // on a phone, the full list is how another wallet app gets opened: there is nothing to scan
          const phone = window.matchMedia("(pointer: coarse)").matches;
          connectWallet({ walletList: [phone ? "wallet_connect" : "wallet_connect_qr"], walletChainType: "ethereum-only", description: phone ? "Choose your wallet." : "Choose WalletConnect, then scan the code with your wallet." });
        }),
      own: async (address) => {
        const wallet = walletsRef.current.find((w) => w.walletClientType !== "privy" && w.address.toLowerCase() === address.toLowerCase());
        return wallet ? ((await wallet.getEthereumProvider()) as unknown as Eip1193) : null;
      },
    }),
    [ready, authenticated, embedded?.address, identityToken, login, logout, connectWallet],
  );
  return (
    <CoreWallet enabled={enabled} privy={bridge}>
      {children}
    </CoreWallet>
  );
}

function CoreWallet({ children, enabled, privy }: { children: ReactNode; enabled: boolean; privy: PrivyBridge | null }) {
  const [accountId, setAccountId] = useState<string | null>(null);
  const [method, setMethod] = useState<WalletState["method"]>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [wallets, setWallets] = useState<InjectedWallet[]>([]);
  // The injected wallet chosen at sign-in, kept for later signatures and transactions.
  const injected = useRef<Eip1193 | null>(null);
  const pendingPrivy = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    authRequest("/api/auth")
      .then(({ data }) => setAccountId(data.accountId ?? null))
      .catch(() => undefined);
    return discoverWallets(setWallets);
  }, [enabled]);

  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setError(message);
      throw e;
    } finally {
      setBusy(false);
    }
  }, []);

  /** SIWE with `provider`: build the message from the API's nonce, sign it, start a session. */
  const signInWith = useCallback(
    (provider: Eip1193) =>
      run(async () => {
        await ensureChain(provider);
        const [address] = (await provider.request({ method: "eth_requestAccounts" })) as string[];
        if (!address) throw new Error("The wallet didn't share an account.");
        const { data: info } = await authRequest<{ siwe: { nonce: string; statement: string; chainId: number } }>("/api/auth");
        const message = siweMessage(address, info.siwe.nonce, info.siwe.statement, info.siwe.chainId);
        const signature = await signWith(provider, address, message);
        const { ok, data } = await authRequest("/api/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message, signature }) });
        if (!ok) throw new Error(data.error ?? "Sign-in failed.");
        setAccountId(data.accountId ?? null);
        setMethod("wallet");
        setChoosing(false);
      }),
    [run],
  );

  /** Swap Privy's identity token (it carries the embedded wallet) for an Orvyn session. */
  const signInWithPrivy = useCallback(
    (identityToken: string) =>
      run(async () => {
        const { ok, data } = await authRequest("/api/auth/privy", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ identityToken }) });
        if (!ok) throw new Error(data.error ?? "Sign-in failed.");
        setAccountId(data.accountId ?? null);
        setMethod("privy");
        setChoosing(false);
      }),
    [run],
  );

  // After Privy's own flow finishes (and the wallet exists), finish Orvyn's sign-in.
  useEffect(() => {
    if (!privy?.loggedIn || !privy.address || !privy.identityToken || !pendingPrivy.current) return;
    pendingPrivy.current = false;
    signInWithPrivy(privy.identityToken).catch(() => undefined);
  }, [privy?.loggedIn, privy?.address, privy?.identityToken, signInWithPrivy]);

  const signIn = useCallback(async () => {
    setError(null);
    setChoosing(true);
  }, []);

  const signOut = useCallback(
    () =>
      run(async () => {
        await authRequest("/api/auth", { method: "DELETE" });
        if (method === "privy") await privy?.logout().catch(() => undefined);
        injected.current = null;
        setAccountId(null);
        setMethod(null);
      }),
    [run, method, privy],
  );

  /** The provider for the signed-in account (re-asked for if the page reloaded). */
  const provider = useCallback(async (): Promise<Eip1193> => {
    if (method === "privy" || (!injected.current && privy?.loggedIn)) return privy!.provider();
    if (injected.current) return injected.current;
    // a wallet on their phone stays connected when the page reloads
    const own = accountId && (await privy?.own(accountId));
    if (own) {
      injected.current = own;
      return own;
    }
    const first = wallets[0]?.provider ?? (typeof window !== "undefined" ? (window as { ethereum?: Eip1193 }).ethereum : undefined);
    if (!first) throw new Error("No wallet found. Install a BNB Chain wallet or sign in with email.");
    injected.current = first;
    return first;
  }, [method, privy, wallets, accountId]);

  const signMessage = useCallback(
    (message: string) =>
      run(async () => {
        const p = await provider();
        const signature = await signWith(p, accountId!, message);
        return { message, signature };
      }),
    [run, provider, accountId],
  );

  const sendCalls = useCallback(
    (calls: UnsignedCall[], chainId?: number) =>
      run(async () => sendCallsWith(await provider(), accountId!, calls, chainId)),
    [run, provider, accountId],
  );

  const signTypedData = useCallback((typed: TypedData) => run(async () => signTypedWith(await provider(), accountId!, typed)), [run, provider, accountId]);

  const sendBnb = useCallback(async (to: string, wei: string) => (await sendCalls([{ to, data: "0x", value: wei }]))[0], [sendCalls]);

  const value = useMemo<WalletState>(
    () => ({ accountId, method, busy, error, signIn, signOut, sendBnb, sendCalls, signMessage, signTypedData, connectPhone: privy?.connectPhone ?? null }),
    [accountId, method, busy, error, signIn, signOut, sendBnb, sendCalls, signMessage, signTypedData, privy?.connectPhone],
  );

  return (
    <WalletContext.Provider value={value}>
      {children}
      {choosing && (
        <SignInChooser
          busy={busy}
          error={error}
          wallets={wallets}
          onPrivy={
            privy
              ? () => {
                  setChoosing(false);
                  if (privy.loggedIn && privy.address && privy.identityToken) signInWithPrivy(privy.identityToken).catch(() => undefined);
                  else {
                    pendingPrivy.current = true;
                    privy.open();
                  }
                }
              : null
          }
          onPhone={
            privy
              ? () => {
                  // Privy's window has the QR code: this one comes back for the signature
                  setChoosing(false);
                  privy
                    .connectPhone()
                    .then((w) => {
                      setChoosing(true);
                      injected.current = w.provider;
                      return signInWith(w.provider);
                    })
                    .catch((e) => {
                      setError((e as Error).message);
                      setChoosing(true);
                    });
                }
              : null
          }
          onWallet={(w) => {
            injected.current = w.provider;
            signInWith(w.provider).catch(() => undefined);
          }}
          onClose={() => setChoosing(false)}
        />
      )}
    </WalletContext.Provider>
  );
}

/** The sign-in choice: Orvyn wallet (email, X, Telegram) or a wallet the person already has. */
function SignInChooser(props: {
  busy: boolean;
  error: string | null;
  wallets: InjectedWallet[];
  onPrivy: (() => void) | null;
  onPhone: (() => void) | null;
  onWallet: (w: InjectedWallet) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && props.onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props]);
  return (
    <div className="modal-backdrop" role="presentation" onClick={props.onClose}>
      <div className="card modal" role="dialog" aria-modal="true" aria-labelledby="signin-title" onClick={(e) => e.stopPropagation()}>
        <div className="card-head">
          <h2 id="signin-title">Sign in to Orvyn</h2>
          <button type="button" className="btn icon-btn" onClick={props.onClose} aria-label="Close">
            ×
          </button>
        </div>
        {props.onPrivy && (
          <>
            <button type="button" className="btn btn-primary btn-block" onClick={props.onPrivy} disabled={props.busy}>
              Continue with email, X or Telegram
            </button>
            <p className="faint" style={{ margin: "6px 0 14px" }}>
              New here? You get your own Orvyn wallet on BNB Chain on first sign-in. Only you can use it.
            </p>
          </>
        )}
        {props.onPhone && (
          <button type="button" className="btn btn-block wallet-option" style={{ marginBottom: 8 }} onClick={props.onPhone} disabled={props.busy}>
            <span>WalletConnect (scan with a wallet on your phone)</span>
          </button>
        )}
        {props.wallets.length > 0 ? (
          <div className="wallet-list">
            {props.wallets.map((w) => (
              <button key={w.id} type="button" className="btn btn-block wallet-option" onClick={() => props.onWallet(w)} disabled={props.busy}>
                {w.icon && <img src={w.icon} alt="" width={20} height={20} />}
                <span>{w.name}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="faint" style={{ margin: "6px 0 0" }}>
            {props.onPhone ? "There's no wallet in this browser, but you can use the ones above." : <>No wallet detected. Install {connectorNames} or sign in with email.</>}
          </p>
        )}
        <p className="faint" style={{ margin: "6px 0 0" }}>{props.busy ? "Check your wallet: it's asking you to sign a message. It costs nothing." : "You sign a message to prove it's your wallet. It costs nothing."}</p>
        {props.error && <p className="error" style={{ marginBottom: 0 }}>{props.error}</p>}
      </div>
    </div>
  );
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used inside WalletProvider");
  return ctx;
}
