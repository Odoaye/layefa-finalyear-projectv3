import pg from "pg";
import { createClient } from "@supabase/supabase-js";
import type { User } from "@/context/AuthContext";
import type { CatalogState } from "@/types/catalog";
import type { FulfillmentState } from "@/lib/fulfillment-engine";
import { supabaseRootCA } from "./supabase-ca";

const globalDB = globalThis as unknown as { marketplacePool?: pg.Pool };
export const pool = globalDB.marketplacePool ?? new pg.Pool({
  connectionString: process.env.SUPABASE_DATABASE_URL,
  ssl: { rejectUnauthorized: true, ca: supabaseRootCA }, max: 5, connectionTimeoutMillis: 15000,
  idleTimeoutMillis: 20000,
});
if (process.env.NODE_ENV !== "production") globalDB.marketplacePool = pool;
export function authClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export function adminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export interface Identity { authId: string; workspace: "demo" | "live"; user: User }
export async function identity(token: string | null): Promise<Identity | null> {
  if (!token) return null;
  const { data, error } = await authClient().auth.getUser(token);
  if (error || !data.user) throw new Error("Your session expired. Please sign in again.");
  const { rows } = await pool.query("select * from public.mc_profiles where auth_id=$1", [data.user.id]);
  const row = rows[0];
  if (!row || row.suspended) throw new Error("Account unavailable or suspended. Contact the administrator.");
  return { authId: data.user.id, workspace: row.workspace, user: { ...row.profile, id: row.id, role: row.role } };
}
const collections = {
  products: "mc_products", vendors: "mc_vendors", reviews: "mc_reviews",
  orders: "mc_orders", notifications: "mc_notifications", messages: "mc_messages",
} as const;
export interface Store { catalog: CatalogState; workflow: FulfillmentState }
export async function loadStore(db: pg.PoolClient, workspace: string): Promise<Store> {
  const fields = Object.entries(collections).map(([key, table]) =>
    `'${key}',(select coalesce(jsonb_agg(payload order by id),'[]'::jsonb) from public.${table} where workspace=$1)`).join(",");
  const config = await db.query(`select payload || jsonb_build_object(${fields}) as payload from public.mc_config where workspace=$1`, [workspace]);
  if (!config.rows.length) throw new Error("Database setup has not completed.");
  const catalog = { version: 1, ...config.rows[0].payload } as CatalogState;
  const workflow = { version: 1, orders: config.rows[0].payload.orders, notifications: config.rows[0].payload.notifications } as FulfillmentState;
  delete (catalog as CatalogState & { orders?: unknown }).orders;
  delete (catalog as CatalogState & { notifications?: unknown }).notifications;
  return { catalog, workflow };
}
export async function saveStore(db: pg.PoolClient, workspace: string, store: Store) {
  for (const [key, table] of Object.entries(collections)) {
    const rows = key === "orders" || key === "notifications" ? store.workflow[key] : store.catalog[key as "products" | "vendors" | "reviews" | "messages"];
    const ids = rows.map(row => row.id);
    await db.query(`with removed as (
      delete from public.${table} where workspace=$1 and not(id=any($2::text[]))
    ) insert into public.${table}(workspace,id,payload)
      select $1,item->>'id',item from jsonb_array_elements($3::jsonb) item
      on conflict(workspace,id) do update set payload=excluded.payload
      where ${table}.payload is distinct from excluded.payload`, [workspace, ids, JSON.stringify(rows)]);
  }
  const { products, vendors, reviews, messages, ...config } = store.catalog;
  await db.query("insert into public.mc_config(workspace,payload) values($1,$2::jsonb) on conflict(workspace) do update set payload=excluded.payload", [workspace, JSON.stringify(config)]);
}
export async function transaction<T>(workspace: string, fn: (db: pg.PoolClient) => Promise<T>, readOnly = false): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query(readOnly ? "begin isolation level repeatable read read only" : "begin");
    if (!readOnly) await db.query("select id from public.mc_workspaces where id=$1 for update", [workspace]);
    const result = await fn(db);
    await db.query("commit");
    return result;
  } catch (error) { await db.query("rollback"); throw error; }
  finally { db.release(); }
}
export async function publicWorkspace(): Promise<"demo" | "live"> {
  const result = await pool.query("select exists(select 1 from public.mc_products where workspace='live') as has_products");
  return result.rows[0].has_products ? "live" : "demo";
}
export async function snapshot(actor: Identity | null) {
  const workspace = actor?.workspace ?? await publicWorkspace();
  return transaction(workspace, async db => {
    const { catalog, workflow } = await loadStore(db, workspace);
    const user = actor?.user;
    const isAdmin = user?.role === "admin";
    const staff = ["admin", "warehouse", "pickup"].includes(user?.role ?? "");
    const visible = catalog.products.filter(p => !catalog.flaggedProductIds.includes(p.id)).map(p => ({
      ...p, vendorListings: p.vendorListings.filter(v => catalog.vendorStatus[v.vendorId] !== "rejected" && catalog.userStatus[v.vendorId] !== "suspended"),
    })).filter(p => p.vendorListings.length);
    const orders = workflow.orders.filter(o => user && (staff || (user.role === "customer" ? o.customerId === user.id : o.vendorId === user.id)))
      .map(o => ({ ...o, pickupCode: user?.role === "admin" || user?.role === "customer" ? o.pickupCode : "" }));
    const accounts = user && isAdmin ? (await db.query("select profile from public.mc_profiles where workspace=$1 and role in ('customer','vendor')", [actor!.workspace])).rows.map(r => r.profile) : user ? [user] : [];
    return {
      workspace, user: user ?? null, accounts,
      catalog: { ...catalog, products: isAdmin || user?.role === "vendor" ? catalog.products : visible,
        messages: isAdmin ? catalog.messages : [], userStatus: isAdmin ? catalog.userStatus : user ? { [user.id]: catalog.userStatus[user.id] } : {} },
      workflow: { ...workflow, orders, notifications: workflow.notifications.filter(n => user?.role === "customer" && n.customerId === user.id) },
    };
  }, true);
}
