"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import GoalGate from "./goal-gate";
import { usePathname } from "next/navigation";
import { call } from "@/lib/client-api";
import type { Account } from "@/lib/server/auth";
const AccountContext = createContext<{
  account: Account;
  guest: boolean;
  signOut: () => Promise<void>;
} | null>(null);
export const useAccount = () => useContext(AccountContext);
export default function AuthGate({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [account, setAccount] = useState<Account | null>(null),
    [guest, setGuest] = useState(true),
    [error, setError] = useState("");
  async function open() {
    setError("");
    try {
      let s: { id: string; name: string | null };
      try {
        s = await call("session");
      } catch {
        await call("session", {});
        s = await call("session");
      }
      const registered = await call<Account | null>("auth/me");
      setGuest(!registered);
      setAccount(
        registered || { id: s.id, name: s.name || "Traveller", email: "" },
      );
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    void Promise.resolve().then(open);
  }, []);
  async function signOut() {
    await call("auth/logout", {});
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith("playtalk-")) sessionStorage.removeItem(key);
    setAccount(null);
    await open();
  }
  if (!account)
    return (
      <main className="auth-loading" role="status">
        {error ? (
          <>
            <p>{error}</p>
            <button onClick={() => void open()}>
              Try opening my journey again
            </button>
          </>
        ) : (
          "Opening your world…"
        )}
      </main>
    );
  return (
    <AccountContext.Provider value={{ account, guest, signOut }}>
      {path.startsWith("/missions/") ||
      path === "/pricing" ||
      path === "/redeem" ||
      path === "/account/withdraw" ? (
        children
      ) : (
        <GoalGate name={account.name}>{children}</GoalGate>
      )}
    </AccountContext.Provider>
  );
}
