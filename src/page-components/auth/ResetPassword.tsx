"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/AuthContext";
import AuthRecoveryShell, { StatusMessage } from "@/page-components/auth/AuthRecoveryShell";

export default function ResetPassword() {
  const { authAction, user, isReady, logout } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      const res = await authAction({ action: "resetPassword", password });
      setSuccess(res.message || "Your password was updated.");
      setPassword(""); setConfirm("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password was not changed.");
    } finally { setBusy(false); }
  };

  return (
    <AuthRecoveryShell title="Choose a new password" description="Set a new password for the account opened from your recovery link." icon={<LockKeyhole className="h-10 w-10" />}>
      {success ? (
        <div className="space-y-4">
          <StatusMessage kind="success">{success} Sign in again with your new password.</StatusMessage>
          <Button asChild className="w-full" data-testid="button-return-login"><Link href="/login" onClick={() => logout()}>Return to sign in</Link></Button>
        </div>
      ) : !isReady ? (
        <div className="space-y-3"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
      ) : !user ? (
        <div className="space-y-4">
          <StatusMessage kind="error">No recovery session found. Open the latest password recovery link from your email, or request a new one.</StatusMessage>
          <Button asChild variant="outline" className="w-full"><Link href="/forgot-password">Request a new link</Link></Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <p className="text-xs text-muted-foreground" data-testid="text-reset-account">Account: <span className="font-medium text-foreground break-all">{user.email}</span></p>
          <div className="space-y-2">
            <Label htmlFor="password">New password</Label>
            <Input id="password" data-testid="input-password" type="password" autoComplete="new-password" placeholder="Minimum 8 characters" value={password} onChange={e => setPassword(e.target.value)} disabled={busy} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm">Confirm password</Label>
            <Input id="confirm" data-testid="input-confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} disabled={busy} />
          </div>
          {error && <StatusMessage kind="error">{error}</StatusMessage>}
          <Button data-testid="button-reset-password" type="submit" className="w-full" disabled={busy}>{busy ? "Saving..." : "Update password"}</Button>
        </form>
      )}
    </AuthRecoveryShell>
  );
}
