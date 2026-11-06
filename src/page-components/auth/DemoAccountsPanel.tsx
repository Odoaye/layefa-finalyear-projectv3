"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { useAuth, type AccountRole, type StaffRole } from "@/context/AuthContext";
import { dashboardForRole } from "@/lib/role-navigation";

const ACCOUNTS = [
  { label: "Customer", role: "customer", email: "customer@demo.com", password: "demo12345" },
  { label: "Vendor · TechStore NG", role: "vendor", email: "vendor@demo.com", password: "demo12345" },
  { label: "Vendor · Naija Deals", role: "vendor", email: "vendor2@demo.com", password: "demo12345" },
  { label: "Admin", role: "admin", email: "admin@demo.com", password: "admin123" },
  { label: "Warehouse staff", role: "warehouse", email: "warehouse@demo.com", password: "warehouse123" },
  { label: "Pickup shop staff", role: "pickup", email: "pickup@demo.com", password: "pickup123" },
] as const;

export default function DemoAccountsPanel() {
  const { signIn, signInStaff } = useAuth();
  const router = useRouter();
  const active = useRef(false);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const login = async (account: typeof ACCOUNTS[number]) => {
    if (active.current) return;
    active.current = true;
    setPending(account.email);
    setError(null);
    try {
      const result = account.role === "customer" || account.role === "vendor"
        ? await signIn(account.role as AccountRole, account.email, account.password)
        : await signInStaff(account.role as StaffRole, account.email, account.password);
      if (result) { setError(result); return; }
      router.replace(dashboardForRole(account.role));
    } catch {
      setError("Could not sign in. Please try again.");
    } finally {
      active.current = false;
      setPending(null);
    }
  };
  return (
    <section aria-labelledby="demo-accounts-title" className="mt-6 rounded-xl border border-primary/25 bg-primary/5 p-4" data-testid="demo-accounts-panel">
      <div className="flex items-center gap-2 mb-1">
        <KeyRound className="w-4 h-4 text-primary" aria-hidden="true" />
        <h3 id="demo-accounts-title" className="text-sm font-bold">Demo logins</h3>
      </div>
      {error && <p role="alert" className="my-3 text-sm text-destructive">{error}</p>}
      <ul className="divide-y divide-primary/15 text-xs">
        {ACCOUNTS.map(a => (
          <li key={a.email} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
            <div className="min-w-0">
              <p className="font-semibold">{a.label}</p>
              <p className="font-mono text-muted-foreground break-all">{a.email} / {a.password}</p>
            </div>
            <button type="button" disabled={pending !== null} onClick={() => void login(a)}
              aria-label={`Sign in as ${a.label}`} data-testid={`demo-login-${a.email.split("@")[0]}`}
              className="shrink-0 rounded-md border border-primary/30 px-2 py-1 font-medium text-primary hover:bg-primary/10 disabled:cursor-wait disabled:opacity-50">
              {pending === a.email ? "Signing in..." : "Sign in"}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
