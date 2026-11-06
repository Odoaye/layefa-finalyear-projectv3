"use client";

import { useState, type FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import AuthRecoveryShell, { StatusMessage } from "@/page-components/auth/AuthRecoveryShell";

export default function ForgotPassword() {
  const { authAction } = useAuth();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null); setSuccess(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError("Enter a valid email address."); return; }
    setBusy(true);
    try {
      const res = await authAction({ action: "recover", email: email.trim() });
      setSuccess(res.message || "The server accepted the recovery request.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Recovery request failed.");
    } finally { setBusy(false); }
  };

  return (
    <AuthRecoveryShell title="Reset your password" description="Enter your account email and we will request a password recovery link." icon={<KeyRound className="h-10 w-10" />}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" data-testid="input-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} disabled={busy} />
        </div>
        {error && <StatusMessage kind="error">{error}</StatusMessage>}
        {success && <StatusMessage kind="success">{success}</StatusMessage>}
        <Button data-testid="button-send-recovery" type="submit" className="w-full" disabled={busy}>{busy ? "Requesting..." : "Send recovery link"}</Button>
      </form>
    </AuthRecoveryShell>
  );
}
