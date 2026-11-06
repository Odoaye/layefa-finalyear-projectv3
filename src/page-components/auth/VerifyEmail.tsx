"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/AuthContext";
import AuthRecoveryShell, { StatusMessage } from "@/page-components/auth/AuthRecoveryShell";

type VerifyType = "signup" | "recovery" | "email";

export default function VerifyEmail() {
  const { authAction, user, isReady } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const tokenHash = params?.get("token_hash");
  const rawType = params?.get("type");
  const type: VerifyType = rawType === "recovery" || rawType === "email" ? rawType : "signup";
  const started = useRef(false);
  const [verifying, setVerifying] = useState(!!tokenHash);
  const [verified, setVerified] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [email, setEmail] = useState(params?.get("email") ?? "");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tokenHash || started.current) return;
    started.current = true;
    authAction({ action: "verify", tokenHash, type })
      .then(res => {
        setVerified(res.message || "Your email link was verified.");
        window.history.replaceState(null, "", window.location.pathname);
        if (type === "recovery") router.replace("/reset-password");
      })
      .catch(err => setVerifyError(err instanceof Error ? err.message : "Verification failed."))
      .finally(() => setVerifying(false));
    // authAction identity changes each render; run once per token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenHash, type, router]);

  const resend = async (e: FormEvent) => {
    e.preventDefault();
    setError(null); setSent(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError("Enter a valid email address."); return; }
    setBusy(true);
    try {
      const res = await authAction({ action: "resend", email: email.trim() });
      setSent(res.message || "The server accepted the resend request.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend verification email.");
    } finally { setBusy(false); }
  };

  return (
    <AuthRecoveryShell title="Verify your email" description="Confirm your address to activate your account." icon={<MailCheck className="h-10 w-10" />}>
      {verifying ? (
        <div className="space-y-3" data-testid="status-verifying"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-10 w-full" /></div>
      ) : verified || (isReady && user && !tokenHash) ? (
        <div className="space-y-4">
          <StatusMessage kind="success">{verified || "Your account is verified and signed in."}{type === "recovery" ? " Redirecting to set a new password." : ""}</StatusMessage>
          {type !== "recovery" && (
            <Button asChild className="w-full" data-testid="button-continue">
              <Link href={isReady && user ? "/" : "/login"}>{isReady && user ? "Continue" : "Go to sign in"}</Link>
            </Button>
          )}
        </div>
      ) : (
        <>
          {verifyError && <StatusMessage kind="error">{verifyError} The link may have expired. Request a new one below.</StatusMessage>}
          {!tokenHash && <p className="text-sm text-muted-foreground">Open the link in the email sent to you. If you need a new one, request it here.</p>}
          <form onSubmit={resend} className="space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" data-testid="input-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} disabled={busy} />
            </div>
            {error && <StatusMessage kind="error">{error}</StatusMessage>}
            {sent && <StatusMessage kind="success">{sent}</StatusMessage>}
            <Button data-testid="button-resend" type="submit" variant="outline" className="w-full" disabled={busy}>{busy ? "Requesting..." : "Resend verification email"}</Button>
          </form>
        </>
      )}
    </AuthRecoveryShell>
  );
}
