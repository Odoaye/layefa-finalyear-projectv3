"use client";

import Link from "next/link";
import { KeyRound } from "lucide-react";

const ACCOUNTS = [
  { role: "Customer", email: "customer@demo.com", password: "demo12345", href: "/login?role=customer" },
  { role: "Vendor · TechStore NG (v1)", email: "vendor@demo.com", password: "demo12345", href: "/login?role=vendor" },
  { role: "Vendor · Naija Deals (v3)", email: "vendor2@demo.com", password: "demo12345", href: "/login?role=vendor" },
  { role: "Admin", email: "admin@demo.com", password: "admin123", href: "/admin" },
  { role: "Warehouse staff", email: "warehouse@demo.com", password: "warehouse123", href: "/warehouse" },
  { role: "Pickup shop staff", email: "pickup@demo.com", password: "pickup123", href: "/pickup" },
];

/** Public demo credentials. Links only open the right sign-in entry; passwords are still checked. */
export default function DemoAccountsPanel() {
  return (
    <section aria-labelledby="demo-accounts-title" className="mt-6 rounded-xl border border-primary/25 bg-primary/5 p-4" data-testid="demo-accounts-panel">
      <div className="flex items-center gap-2 mb-1">
        <KeyRound className="w-4 h-4 text-primary" aria-hidden="true" />
        <h3 id="demo-accounts-title" className="text-sm font-bold">Demo logins</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-3">Public demo accounts stored in the database. Use the exact password shown for each account. Demo accounts run in a separate shared demo workspace, apart from live personal accounts.</p>
      <ul className="divide-y divide-primary/15 text-xs">
        {ACCOUNTS.map(a => (
          <li key={a.email} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
            <div className="min-w-0">
              <p className="font-semibold">{a.role}</p>
              <p className="font-mono text-muted-foreground break-all">{a.email} / {a.password}</p>
            </div>
            <Link href={a.href} className="shrink-0 rounded-md border border-primary/30 px-2 py-1 font-medium text-primary hover:bg-primary/10">Sign-in page</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
