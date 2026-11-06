"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Eye, EyeOff, LogIn, ArrowLeft, User, Store, AlertCircle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import DemoAccountsPanel from "./DemoAccountsPanel";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type FormData = z.infer<typeof schema>;
type LoginRole = "customer" | "vendor";

const COPY: Record<LoginRole, { title: string; sub: string; emailLabel: string; placeholder: string; button: string }> = {
  customer: {
    title: "Sign in to shop",
    sub: "Pick up your saved items, cart and price alerts.",
    emailLabel: "Email Address",
    placeholder: "you@example.com",
    button: "Sign in as Customer",
  },
  vendor: {
    title: "Sign in to your shop",
    sub: "Manage listings, prices and orders for your store.",
    emailLabel: "Business Email",
    placeholder: "shop@example.com",
    button: "Sign in as Vendor",
  },
};

function safeNext(next: string | null): string | null {
  if (!next) return null;
  if (!next.startsWith("/dashboard")) return null;
  if (next !== "/dashboard" && !next.startsWith("/dashboard/")) return null;
  if (next.startsWith("//") || next.includes("\\") || next.includes("://") || next.includes("..")) return null;
  return next;
}

export default function Login() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signIn } = useAuth();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRoleTab] = useState<LoginRole>(searchParams?.get("role") === "vendor" ? "vendor" : "customer");
  const [formError, setFormError] = useState<string | null>(null);
  const copy = COPY[role];

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (data: FormData) => {
    setFormError(null);
    const err = await signIn(role, data.email, data.password);
    if (err) { setFormError(err); return; }
    toast({ title: "Welcome back", description: "You are now signed in." });
    if (role === "vendor") router.push("/vendor");
    else router.push(safeNext(searchParams?.get("next") ?? null) ?? "/dashboard");
  };

  const switchRole = (r: LoginRole) => { setRoleTab(r); setFormError(null); };

  return (
    <div className="min-h-screen bg-background flex">
      <div className="hidden lg:flex lg:w-1/2 bg-primary flex-col items-center justify-center p-12 text-primary-foreground">
        <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} className="max-w-md text-center">
          <div className="w-16 h-16 bg-primary-foreground/20 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <span className="text-2xl font-black">MC</span>
          </div>
          <h1 className="text-3xl font-bold mb-4">Welcome to MarketCompare</h1>
          <p className="text-primary-foreground/80 leading-relaxed">Nigeria's smartest marketplace. Compare prices across thousands of vendors and always get the best deal.</p>
        </motion.div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-6">
            <ArrowLeft className="w-4 h-4" /> Back to browsing
          </Link>
          <div className="text-center mb-6">
            <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center mx-auto mb-4 lg:hidden">
              <span className="text-primary-foreground font-bold">MC</span>
            </div>
            <h2 className="text-2xl font-bold">{copy.title}</h2>
            <p className="text-muted-foreground text-sm mt-1">{copy.sub}</p>
          </div>

          <div role="radiogroup" aria-label="Account type" className="grid grid-cols-2 gap-1 p-1 mb-6 rounded-xl bg-muted">
            {(["customer", "vendor"] as LoginRole[]).map(r => {
              const active = role === r;
              const Icon = r === "customer" ? User : Store;
              return (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-testid={`login-role-${r}`}
                  onClick={() => switchRole(r)}
                  className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  <Icon className={`w-4 h-4 ${active ? "text-primary" : ""}`} aria-hidden="true" />
                  {r === "customer" ? "Customer" : "Vendor"}
                </button>
              );
            })}
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
              {formError && (
                <div role="alert" className="flex gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" /><span>{formError}</span>
                </div>
              )}
              <FormField control={form.control} name="email" render={({ field }) => (
                <FormItem>
                  <FormLabel>{copy.emailLabel}</FormLabel>
                  <FormControl><Input data-testid="input-email" type="email" autoComplete="email" placeholder={copy.placeholder} {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="password" render={({ field }) => (
                <FormItem>
                  <div className="flex items-center justify-between">
                    <FormLabel>Password</FormLabel>
                    <Link href="/forgot-password" className="text-xs text-primary hover:underline">Forgot password?</Link>
                  </div>
                  <FormControl>
                    <div className="relative">
                      <Input data-testid="input-password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Minimum 8 characters" className="pr-10" {...field} />
                      <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <Button disabled={form.formState.isSubmitting} data-testid="button-submit" type="submit" className="w-full gap-2" size="lg">
                <LogIn className="w-4 h-4" /> {copy.button}
              </Button>
            </form>
          </Form>

          <p className="text-center text-sm text-muted-foreground mt-6">
            Don't have an account? <Link href="/register" className="text-primary font-medium hover:underline">Create account</Link>
          </p>
          <DemoAccountsPanel />
        </motion.div>
      </div>
    </div>
  );
}
