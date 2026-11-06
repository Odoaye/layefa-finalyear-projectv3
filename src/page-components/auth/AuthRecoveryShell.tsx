"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Info } from "lucide-react";

export default function AuthRecoveryShell({ title, description, icon, children }: { title: string; description: string; icon: ReactNode; children: ReactNode }) {
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-background p-6">
      <section className="w-full max-w-md space-y-5 rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="text-primary">{icon}</div>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold" data-testid="text-auth-title">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {children}
        <p className="flex gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Email delivery depends on the Supabase redirect URL and SMTP configuration. If an email does not arrive, check spam or ask the administrator to confirm those settings.</span>
        </p>
        <div className="flex flex-wrap gap-4 text-sm">
          <Link href="/login" className="font-medium text-primary hover:underline">Back to sign in</Link>
          <Link href="/" className="text-muted-foreground hover:underline">Browse products</Link>
        </div>
      </section>
    </main>
  );
}

export function StatusMessage({ kind, children }: { kind: "success" | "error"; children: ReactNode }) {
  return (
    <div role={kind === "error" ? "alert" : "status"} data-testid={`status-${kind}`}
      className={`rounded-lg border p-3 text-sm ${kind === "error" ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-primary/30 bg-primary/10 text-foreground"}`}>
      {children}
    </div>
  );
}
