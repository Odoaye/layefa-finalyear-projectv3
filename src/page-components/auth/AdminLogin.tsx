"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ShieldCheck, ArrowLeft, Eye, EyeOff, AlertCircle, KeyRound, Warehouse, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import DemoAccountsPanel from "./DemoAccountsPanel";

type StaffRole = "admin" | "warehouse" | "pickup";

const COPY: Record<StaffRole, { title: string; sub: string; button: string; email: string; icon: typeof ShieldCheck }> = {
  admin: { title: "Admin access", sub: "Restricted area. Sign in with the demo admin account.", button: "Unlock admin", email: "admin@demo.com", icon: ShieldCheck },
  warehouse: { title: "Warehouse staff", sub: "Receive vendor packages and dispatch them to pickup shops.", button: "Open warehouse desk", email: "warehouse@demo.com", icon: Warehouse },
  pickup: { title: "Pickup shop staff", sub: "Receive packages and hand them over with the customer's code.", button: "Open pickup counter", email: "pickup@demo.com", icon: Store },
};

export default function AdminLogin({ staffRole = "admin" }: { staffRole?: StaffRole }) {
  const { signInStaff } = useAuth();
  const copy = COPY[staffRole];
  const Icon = copy.icon;
  const [email, setEmail] = useState(copy.email);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) { setError("Enter the staff email."); return; }
    if (!password.trim()) { setError("Enter the password."); return; }
    setBusy(true);
    setError(await signInStaff(staffRole, email.trim(), password));
    setBusy(false);
  };

  return (
    <div className="min-h-[100dvh] bg-background flex items-center justify-center p-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-6">
          <ArrowLeft className="w-4 h-4" /> Return to shop
        </Link>
        <div className="text-center mb-6">
          <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center mx-auto mb-4">
            <Icon className="w-6 h-6 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold">{copy.title}</h1>
          <p className="text-muted-foreground text-sm mt-1">{copy.sub}</p>
        </div>

        <form onSubmit={onSubmit} className="bg-card border border-border rounded-xl p-6 space-y-4" noValidate>
          {error && (
            <div role="alert" className="flex gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" /><span>{error}</span>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="staff-email">Staff email</Label>
            <Input id="staff-email" data-testid="input-staff-email" type="email" autoComplete="username" value={email}
              onChange={e => { setEmail(e.target.value); if (error) setError(null); }} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="admin-password">Password</Label>
            <div className="relative">
              <Input id="admin-password" data-testid="input-admin-password" type={show ? "text" : "password"} autoComplete="off"
                value={password} aria-invalid={!!error}
                onChange={e => { setPassword(e.target.value); if (error) setError(null); }} className="pr-10" />
              <button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <Button disabled={busy} data-testid="button-admin-submit" type="submit" className="w-full gap-2" size="lg">
            <KeyRound className="w-4 h-4" /> {copy.button}
          </Button>
          <p className="text-xs text-muted-foreground">Supabase verifies this login. Public demo staff can access demo records only.</p>
        </form>
        <DemoAccountsPanel />
      </motion.div>
    </div>
  );
}
