import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pool, adminClient } from "../src/lib/server/database";

// Uses secrets only inside the runtime; never logs credentials or session tokens.
const base = `https://${process.env.REPLIT_DEV_DOMAIN}`;
async function request(body?: unknown, token?: string, expected = 200) {
  const response = await fetch(`${base}/backend`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const value = await response.json();
  assert.equal(response.status, expected, value.error || "Unexpected response");
  return value;
}
async function login(role: string, email: string, password: string) {
  return (await request({ action: "login", role, email, password })).session.access_token as string;
}
const auth = adminClient();
const createdUsers: string[] = [];
const createdProducts: string[] = [];
const createdOrders: string[] = [];
const marker = `verify-${randomUUID().slice(0, 8)}`;
async function main() {
  const publicState = await request();
  assert.equal(publicState.workflow.orders.length, 0);
  assert.equal(publicState.accounts.length, 0);
  assert.equal(publicState.catalog.messages.length, 0);
  await request({ action: "addProduct", input: {} }, undefined, 400);
  const customer = await login("customer", "customer@demo.com", "demo12345");
  const vendor = await login("vendor", "vendor@demo.com", "demo12345");
  const vendor2 = await login("vendor", "vendor2@demo.com", "demo12345");
  const admin = await login("admin", "admin@demo.com", "admin123");
  const warehouse = await login("warehouse", "warehouse@demo.com", "warehouse123");
  const pickup = await login("pickup", "pickup@demo.com", "pickup123");
  await request({ action: "login", role: "customer", email: "customer@demo.com", password: "wrong-password" }, undefined, 400);
  process.stdout.write("PASS real password checks, six role logins, anonymous data filtering\n");
  const input = { name: marker, category: "Electronics", description: "Integration verification product for the purchase-to-pickup workflow.",
    price: 24500, stock: 4, shippingDays: 2 };
  const p = (await request({ action: "addProduct", input }, vendor)).result;
  createdProducts.push(p.id);
  assert((await request(undefined, vendor)).catalog.products.some((v: { id: string }) => v.id === p.id));
  await request({ action: "updatePrice", id: p.id, price: 26000 }, vendor2, 400);
  await request({ action: "updatePrice", id: p.id, price: 25000 }, vendor);
  const checkout = {
    checkoutKey: marker, items: [{ product: { id: p.id }, vendor: { vendorId: "v1" }, quantity: 2 }],
    recipient: { fullName: "Verification Customer", email: "customer@demo.com", phone: "08012345678" },
    paymentMethod: "bank-transfer", pickupPointId: "lagos-central",
  };
  const payment = await request({ action: "placePaidOrders", input: checkout }, customer);
  createdOrders.push(...payment.result.orderIds);
  assert.equal(payment.result.total, 50000);
  assert.equal(payment.snapshot.catalog.products.find((v: { id: string }) => v.id === p.id).vendorListings[0].stock, 2);
  const duplicate = await request({ action: "placePaidOrders", input: checkout }, customer);
  assert.deepEqual(duplicate.result, payment.result);
  assert.equal(duplicate.snapshot.catalog.products.find((v: { id: string }) => v.id === p.id).vendorListings[0].stock, 2);
  const orderId = payment.result.orderIds[0];
  assert(!(await request(undefined, vendor2)).workflow.orders.some((o: { id: string }) => o.id === orderId));
  const detail = { location: "Verification warehouse", reference: marker, notes: "Package checked and seal intact.", condition: "Good, sealed" };
  await request({ action: "advanceOrder", id: orderId, target: "at_warehouse", input: detail }, warehouse, 400);
  for (const [token, target] of [[vendor, "in_transit_warehouse"], [warehouse, "at_warehouse"], [warehouse, "in_transit_pickup"], [pickup, "ready_for_pickup"]]) {
    await request({ action: "advanceOrder", id: orderId, target, input: detail }, token);
  }
  const customerState = await request(undefined, customer);
  const order = customerState.workflow.orders.find((o: { id: string }) => o.id === orderId);
  assert.equal(order.stage, "ready_for_pickup");
  assert(customerState.workflow.notifications.some((n: { orderId: string }) => n.orderId === orderId));
  assert.equal((await request(undefined, warehouse)).workflow.orders.find((o: { id: string }) => o.id === orderId).pickupCode, "");
  await request({ action: "advanceOrder", id: orderId, target: "collected", input: { ...detail, recipientName: "Verification Customer", pickupCode: "WRONG" } }, pickup, 400);
  await request({ action: "advanceOrder", id: orderId, target: "collected", input: { ...detail, recipientName: "Verification Customer", pickupCode: order.pickupCode } }, pickup);
  await request({ action: "addReview", id: p.id, rating: 5, comment: "Verified end-to-end pickup and product experience." }, customer);
  const reviewId = `review-c1-${p.id}`;
  await request({ action: "replyReview", id: reviewId, reply: "Thank you for collecting your package." }, vendor);
  const msg = await request({ action: "sendMessage", input: { name: "Verification Customer", email: "customer@demo.com", subject: marker, message: "Verification contact message saved for the admin inbox." } }, customer);
  await request({ action: "resolveMessage", id: msg.result }, admin);
  assert((await request(undefined, admin)).catalog.messages.find((m: { id: string }) => m.id === msg.result).resolvedAt);
  await request({ action: "setProductFlag", id: p.id, flagged: true }, admin);
  assert(!(await request(undefined, customer)).catalog.products.some((v: { id: string }) => v.id === p.id));
  await request({ action: "setProductFlag", id: p.id, flagged: false }, admin);
  process.stdout.write("PASS persistent product/pricing, ownership, stock, idempotent payment, all warehouse/pickup checkpoints, notifications, review/reply, inbox and moderation\n");

  // Create disposable confirmed identities without emailing anyone.
  const secret = `Verify!${randomUUID()}`;
  const realTokens: string[] = [];
  for (const role of ["vendor", "admin"]) {
    const email = `${marker}-${role}@example.test`;
    const result = await auth.auth.admin.createUser({ email, password: secret, email_confirm: true,
      user_metadata: { name: `${marker} ${role}`, role } });
    assert(!result.error && result.data.user);
    const id = result.data.user!.id;
    createdUsers.push(id);
    // A metadata-admin signup must be downgraded to customer by the database trigger.
    const actualRole = role === "vendor" ? "vendor" : "customer";
    realTokens.push(await login(actualRole, email, secret));
  }
  const [realVendor, realCustomer] = realTokens;
  const liveP = (await request({ action: "addProduct", input: { ...input, name: `${marker} live` } }, realVendor)).result;
  createdProducts.push(liveP.id);
  assert.equal((await request(undefined, realCustomer)).workspace, "live");
  assert(!(await request(undefined, admin)).catalog.products.some((p: { id: string }) => p.id === liveP.id));
  await request({ action: "setProductFlag", id: liveP.id, flagged: true }, admin, 400);
  assert((await request()).catalog.products.some((p: { id: string }) => p.id === liveP.id));
  const who = (await request(undefined, realCustomer)).user;
  await request({ action: "updateProfile", input: { name: `${marker} Updated`, email: who.email, phone: "08012345678", address: "12 Verification Road" } }, realCustomer);
  assert.equal((await request(undefined, realCustomer)).user.name, `${marker} Updated`);
  process.stdout.write("PASS live account persistence, privilege-escalation prevention, public live inventory and demo/live isolation\n");
}
async function cleanup() {
  for (const workspace of ["demo", "live"]) {
    await pool.query("delete from public.mc_products where workspace=$1 and id=any($2::text[])", [workspace, createdProducts]);
    await pool.query("delete from public.mc_orders where workspace=$1 and id=any($2::text[])", [workspace, createdOrders]);
    await pool.query("delete from public.mc_reviews where workspace=$1 and payload->>'productId'=any($2::text[])", [workspace, createdProducts]);
    await pool.query("delete from public.mc_notifications where workspace=$1 and payload->>'orderId'=any($2::text[])", [workspace, createdOrders]);
    await pool.query("delete from public.mc_messages where workspace=$1 and payload->>'subject'=$2", [workspace, marker]);
    await pool.query(`update public.mc_config set payload=jsonb_set(payload,'{reviewReplies}',
      coalesce((select jsonb_object_agg(key,value) from jsonb_each(payload->'reviewReplies') e
      where not exists(select 1 from unnest($2::text[]) p where e.key like '%'||p||':%')),'{}'::jsonb))
      where workspace=$1`, [workspace, createdProducts]);
  }
  for (const id of createdUsers) {
    await pool.query("delete from public.mc_vendors where workspace='live' and id=$1", [id]);
    await auth.auth.admin.deleteUser(id);
  }
}
main().catch(error => {
  process.stderr.write(`Verification failed: ${error instanceof assert.AssertionError ? error.message : "request or service error (credentials suppressed)"}\n`);
  process.exitCode = 1;
}).finally(async () => { await cleanup(); await pool.end(); });
