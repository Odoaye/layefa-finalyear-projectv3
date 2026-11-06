import fs from "node:fs/promises";
import { pool, adminClient, saveStore, transaction } from "../src/lib/server/database";
import { createCatalogSeed } from "../src/lib/catalog-seed";
import { createSeedState } from "../src/lib/fulfillment-engine";

const demos = [
  { id: "c1", name: "Demo Customer", email: "customer@demo.com", role: "customer", password: "demo12345" },
  { id: "v1", name: "TechStore NG", email: "vendor@demo.com", role: "vendor", shopName: "TechStore NG", password: "demo12345" },
  { id: "v3", name: "Naija Deals", email: "vendor2@demo.com", role: "vendor", shopName: "Naija Deals", password: "demo12345" },
  { id: "a1", name: "Demo Admin", email: "admin@demo.com", role: "admin", password: "admin123" },
  { id: "w1", name: "Warehouse Staff", email: "warehouse@demo.com", role: "warehouse", password: "warehouse123" },
  { id: "s1", name: "Pickup Staff", email: "pickup@demo.com", role: "pickup", password: "pickup123" },
];
async function main() {
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (anon.startsWith("sb_secret_") || (anon.split(".").length === 3 &&
    JSON.parse(Buffer.from(anon.split(".")[1], "base64url").toString()).role !== "anon")) {
    throw new Error("The public key is not an anon/publishable key.");
  }
  const migration = await fs.readFile(new URL("./001_marketplace.sql", import.meta.url), "utf8");
  await pool.query(migration);
  for (const workspace of ["demo", "live"]) await transaction(workspace, async db => {
    const check = await db.query("select workspace from public.mc_config where workspace=$1", [workspace]);
    if (check.rows.length) return; // Never overwrite existing records on repeat setup.
    await saveStore(db, workspace, { catalog: createCatalogSeed(workspace === "demo"),
      workflow: workspace === "demo" ? createSeedState() : { version: 1, orders: [], notifications: [] } });
  });
  const admin = adminClient();
  for (const demo of demos) {
    const check = await pool.query("select auth_id from public.mc_profiles where workspace='demo' and id=$1", [demo.id]);
    if (check.rows.length) continue;
    const { password, ...profile } = demo;
    const { data, error } = await admin.auth.admin.createUser({
      email: demo.email, password, email_confirm: true, user_metadata: { name: demo.name, role: demo.role },
    });
    if (error || !data.user) throw new Error("Could not create a demo account. Check Supabase auth configuration.");
    await pool.query("update public.mc_profiles set workspace='demo',id=$1,role=$2,profile=$3::jsonb where auth_id=$4",
      [demo.id, demo.role, JSON.stringify(profile), data.user.id]);
  }
  process.stdout.write("Supabase schema installed. Six isolated demo accounts seeded. Live workspace starts without demo inventory or orders.\n");
}
main().catch(error => {
  // Never print raw database/network errors, which may contain connection credentials.
  process.stderr.write(`Setup failed (${error?.code ?? "configuration"}). Credentials suppressed.\n`);
  process.exitCode = 1;
}).finally(() => pool.end());
