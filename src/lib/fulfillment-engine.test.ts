import assert from "node:assert/strict";
import test from "node:test";
import { createPaidOrders, createSeedState, advanceShipment, cancelShipment, parseState } from "./fulfillment-engine";
import { products } from "../data/mockData";
import type { User } from "../context/AuthContext";
import type { CheckoutInput, CheckpointInput, FulfillmentStage } from "../types/fulfillment";

const customer: User = { id: "c1", name: "Demo Customer", email: "customer@demo.com", role: "customer" };
const vendor: User = { id: "v1", name: "TechStore NG", email: "vendor@demo.com", role: "vendor" };
const warehouse: User = { id: "w1", name: "Warehouse Staff", email: "warehouse@demo.com", role: "warehouse" };
const pickup: User = { id: "s1", name: "Pickup Staff", email: "pickup@demo.com", role: "pickup" };
const admin: User = { id: "a1", name: "Demo Admin", email: "admin@demo.com", role: "admin" };
function checkout(): CheckoutInput {
  const product = products.find(p => p.vendorListings.some(v => v.vendorId === "v1" && v.stock > 0))!;
  return { checkoutKey: crypto.randomUUID(), items: [{ product, vendor: product.vendorListings.find(v => v.vendorId === "v1")!, quantity: 1 }],
    recipient: { fullName: "Demo Customer", email: "customer@demo.com", phone: "08012345678" },
    paymentMethod: "bank-transfer", pickupPointId: "lagos-central" };
}
const details: CheckpointInput = { location: "Demo depot", reference: "DEMO-REF-001", notes: "Package counted and checked.", condition: "Good" };

test("payment creates owned paid packages and is idempotent", () => {
  const input = checkout();
  const first = createPaidOrders(createSeedState(), customer, input);
  const next = createPaidOrders(first.state, customer, input);
  assert.deepEqual(next.receipt, first.receipt);
  assert.equal(next.state.orders.length, first.state.orders.length);
  assert.equal(first.state.orders[0].customerId, customer.id);
  assert.equal(first.state.orders[0].stage, "paid");
  assert.equal(first.state.notifications[0].customerId, customer.id);
});

test("full handoff sequence records actors, notifications and validated collection", () => {
  const created = createPaidOrders(createSeedState(), customer, checkout());
  const id = created.receipt.orderIds[0];
  let state = created.state;
  for (const [actor, target] of [
    [vendor, "in_transit_warehouse"], [warehouse, "at_warehouse"],
    [warehouse, "in_transit_pickup"], [pickup, "ready_for_pickup"],
  ] as [User, FulfillmentStage][]) state = advanceShipment(state, actor, id, target, details);
  const order = state.orders.find(o => o.id === id)!;
  assert.equal(order.history.length, 5);
  assert.ok(state.notifications.some(n => n.orderId === id && n.title.includes("Ready")));
  assert.throws(() => advanceShipment(state, pickup, id, "collected",
    { ...details, recipientName: "Demo Customer", pickupCode: "WRONG" }), /matching pickup code/);
  state = advanceShipment(state, pickup, id, "collected",
    { ...details, recipientName: "Demo Customer", pickupCode: order.pickupCode });
  assert.equal(state.orders.find(o => o.id === id)!.status, "delivered");
  assert.equal(state.orders.find(o => o.id === id)!.history[5].actorRole, "pickup");
  assert.deepEqual(parseState(JSON.stringify(state)), state);
});

test("wrong roles, wrong vendors, skips, repeats and late cancellation are blocked", () => {
  const created = createPaidOrders(createSeedState(), customer, checkout());
  const id = created.receipt.orderIds[0];
  assert.throws(() => createPaidOrders(created.state, vendor, checkout()), /customer/);
  assert.throws(() => advanceShipment(created.state, warehouse, id, "at_warehouse", details), /cannot be skipped/);
  assert.throws(() => advanceShipment(created.state, { ...vendor, id: "v3" }, id, "in_transit_warehouse", details), /role/);
  assert.throws(() => advanceShipment(created.state, customer, id, "in_transit_warehouse", details), /role/);
  const sent = advanceShipment(created.state, vendor, id, "in_transit_warehouse", details);
  assert.throws(() => advanceShipment(sent, vendor, id, "in_transit_warehouse", details), /repeated/);
  assert.throws(() => cancelShipment(sent, customer, id), /awaiting vendor dispatch/);
  assert.throws(() => advanceShipment(sent, warehouse, id, "at_warehouse", { ...details, condition: "" }), /condition/);
});

test("admin oversight, cancellation and vendor-split accounting remain consistent", () => {
  const input = checkout();
  const product = products.find(p => p.vendorListings.some(v => v.vendorId === "v3" && v.stock > 0))!;
  input.items.push({ product, vendor: product.vendorListings.find(v => v.vendorId === "v3")!, quantity: 1 });
  const created = createPaidOrders(createSeedState(), customer, input);
  assert.equal(created.receipt.orderIds.length, 2);
  assert.equal(created.receipt.total, input.items.reduce((s, l) => s + l.vendor.price * l.quantity, 0));
  const id = created.receipt.orderIds[0];
  const cancelled = cancelShipment(created.state, customer, id);
  assert.equal(cancelled.orders.find(o => o.id === id)!.paymentStatus, "refunded");
  assert.throws(() => cancelShipment(created.state, { ...customer, id: "another-customer" }, id), /another/);
  const forwarded = advanceShipment(created.state, admin, id, "in_transit_warehouse", details);
  assert.equal(forwarded.orders.find(o => o.id === id)!.history[1].actorRole, "admin");
});

test("checkout accepts newly created catalog products and uses canonical current prices", () => {
  const input = checkout();
  const product = { ...input.items[0].product, id: "new-live-product",
    vendorListings: [{ ...input.items[0].vendor, price: 25000, stock: 3 }] };
  input.items = [{ product, vendor: { ...product.vendorListings[0], price: 1 }, quantity: 2 }];
  const created = createPaidOrders(createSeedState(), customer, input,
    { products: [product], vendors: [] });
  assert.equal(created.receipt.total, 50000);
  assert.equal(created.state.orders[0].items[0].productId, product.id);
  assert.throws(() => createPaidOrders(createSeedState(), customer, { ...input, items: [
    { ...input.items[0], quantity: 4 },
  ] }, { products: [product], vendors: [] }), /exceeds the demo stock/);
});
