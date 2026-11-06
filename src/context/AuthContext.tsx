"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { CatalogState } from "@/types/catalog";
import type { FulfillmentState } from "@/lib/fulfillment-engine";
import type { Command } from "@/lib/server/commands";

export type AccountRole = "customer" | "vendor";
export type StaffRole = "admin" | "warehouse" | "pickup";
export type Role = AccountRole | StaffRole;
export interface User {
  id: string; name: string; email: string; role: Role; phone?: string; shopName?: string;
  businessType?: string; address?: string; cacNumber?: string; description?: string;
}
type RegistrationProfile = Omit<User, "id" | "role"> & { role: AccountRole };
export type ProfileUpdate = Pick<User, "name" | "email" | "phone" | "address" | "shopName" | "description">;
export interface ServerSnapshot {
  workspace: "demo" | "live"; user: User | null; accounts: User[];
  catalog: CatalogState; workflow: FulfillmentState;
}
interface Session { access_token: string; refresh_token: string; expires_at?: number }
const SESSION_KEY = "marketcompare.supabase.session.v1";
interface AuthContextType {
  user: User | null; accounts: User[]; role: Role | null; isAuthenticated: boolean; isReady: boolean;
  data: ServerSnapshot | null; connectionError: string | null;
  signIn: (role: AccountRole, email: string, password: string) => Promise<string | null>;
  register: (profile: RegistrationProfile, password: string) => Promise<string | null>;
  updateProfile: (profile: ProfileUpdate) => Promise<string | null>;
  signInAdmin: (password: string) => Promise<string | null>;
  signInStaff: (role: StaffRole, email: string, password: string) => Promise<string | null>;
  logout: () => void;
  refresh: () => Promise<void>;
  command: <T = void>(input: Command) => Promise<T>;
  authAction: (input: Record<string, unknown>) => Promise<{ message?: string }>;
}
const Context = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<ServerSnapshot | null>(null);
  const [isReady, setReady] = useState(false);
  const [connectionError, setError] = useState<string | null>(null);
  const session = useRef<Session | null>(null);
  const refreshPending = useRef<Promise<void> | null>(null);
  const revision = useRef(0);
  const identityGeneration = useRef(0);

  const saveSession = useCallback((next: Session | null) => {
    session.current = next;
    if (next) sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    else sessionStorage.removeItem(SESSION_KEY);
  }, []);
  const request = useCallback(async (input?: unknown, authenticate = true) => {
    if (authenticate && session.current?.expires_at && session.current.expires_at < Date.now() / 1000 + 90) {
      if (!refreshPending.current) refreshPending.current = (async () => {
        const response = await fetch("/backend", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "refresh", refreshToken: session.current?.refresh_token }) });
        const value = await response.json();
        if (!response.ok || !value.session) { saveSession(null); throw new Error(value.error || "Session expired. Sign in again."); }
        saveSession(value.session);
      })().finally(() => { refreshPending.current = null; });
      await refreshPending.current;
    }
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (authenticate && session.current) headers.Authorization = `Bearer ${session.current.access_token}`;
    const response = await fetch("/backend", {
      method: input === undefined ? "GET" : "POST", headers, cache: "no-store",
      ...(input === undefined ? {} : { body: JSON.stringify(input) }),
    });
    const value = await response.json();
    if (!response.ok) throw new Error(value.error || "The request could not be completed.");
    return value;
  }, [saveSession]);
  const refresh = useCallback(async () => {
    const version = ++revision.current;
    try {
      const next = await request();
      if (version === revision.current) { setData(next); setError(null); }
    } catch (error) {
      if (version === revision.current) {
        setError(error instanceof Error ? error.message : "Connection unavailable.");
        // Never expose a prior user's state after a rejected/expired session.
        setData(null);
      }
      throw error;
    } finally { setReady(true); }
  }, [request]);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (raw) session.current = JSON.parse(raw);
      // Supabase email links may return an implicit-flow session in the fragment.
      const hash = new URLSearchParams(window.location.hash.slice(1));
      if (hash.has("access_token") && hash.has("refresh_token")) {
        saveSession({ access_token: hash.get("access_token")!, refresh_token: hash.get("refresh_token")!,
          expires_at: Number(hash.get("expires_at")) || Math.floor(Date.now() / 1000) + Number(hash.get("expires_in") || 3600) });
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    } catch { session.current = null; }
    const load = () => { void refresh().catch(() => {}); };
    load();
    const timer = window.setInterval(load, 15000);
    window.addEventListener("focus", load);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", load); };
  }, [refresh, saveSession]);

  const command = async <T,>(input: Command): Promise<T> => {
    const generation = identityGeneration.current;
    ++revision.current;
    const value = await request(input);
    if (generation === identityGeneration.current) {
      // A focus/poll read started during the write must not suppress its saved result.
      ++revision.current;
      setData(value.snapshot); setError(null);
    }
    return value.result as T;
  };
  const login = async (role: Role, email: string, password: string) => {
    try {
      const value = await request({ action: "login", role, email, password }, false);
      ++identityGeneration.current;
      saveSession(value.session); setData(null);
      await refresh(); return null;
    } catch (error) { return error instanceof Error ? error.message : "Sign-in failed."; }
  };
  const register = async (profile: RegistrationProfile, password: string) => {
    try {
      const value = await request({ action: "signup", profile, password }, false);
      if (!value.session) return "VERIFY_EMAIL";
      ++identityGeneration.current;
      saveSession(value.session); setData(null); await refresh(); return null;
    } catch (error) { return error instanceof Error ? error.message : "Account creation failed."; }
  };
  const updateProfile = async (input: ProfileUpdate) => {
    try { await command({ action: "updateProfile", input }); return null; }
    catch (error) { return error instanceof Error ? error.message : "Profile was not saved."; }
  };
  const logout = () => {
    void request({ action: "logout" }).catch(() => {});
    ++identityGeneration.current;
    ++revision.current; saveSession(null); setData(null);
    void refresh().catch(() => {});
  };
  const authAction = async (input: Record<string, unknown>) => {
    const value = await request({ ...input, ...(input.action === "resetPassword" ? { refreshToken: session.current?.refresh_token } : {}) });
    if (value.session) { ++identityGeneration.current; saveSession(value.session); await refresh(); }
    return value;
  };
  return <Context.Provider value={{
    user: data?.user ?? null, accounts: data?.accounts ?? [], role: data?.user?.role ?? null,
    isAuthenticated: !!data?.user, isReady, data, connectionError, refresh, command, authAction,
    signIn: login, register, updateProfile,
    signInAdmin: password => login("admin", "admin@demo.com", password),
    signInStaff: login, logout,
  }}>
    {connectionError && <div role="alert" className="border-b border-destructive bg-destructive/10 p-3 text-sm text-destructive">
      {connectionError} <button type="button" onClick={() => void refresh().catch(() => {})} className="underline">Retry connection</button>
      <button type="button" onClick={logout} className="ml-3 underline">Clear session</button>
    </div>}
    {children}
  </Context.Provider>;
}
export function useAuth() {
  const context = useContext(Context);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
