import { orders as seedOrders, products, vendors } from "../data/mockData";
import { PICKUP_POINTS, STAGES, STAGE_LABELS } from "../types/fulfillment";
import type { CheckoutInput, CheckpointInput, FulfillmentStage, OrderNotification, PaymentReceipt, WorkflowOrder } from "../types/fulfillment";
import type { User } from "../context/AuthContext";
import type { Order, Product, Vendor } from "../types";

export interface FulfillmentState {
  version: 1;
  orders: WorkflowOrder[];
  notifications: OrderNotification[];
}
export const STORE_KEY = "marketcompare.mock.fulfillment.v1";
const legacyStatus: Record<FulfillmentStage, Order["status"]> = {
  paid: "placed", in_transit_warehouse: "shipped", at_warehouse: "shipped",
  in_transit_pickup: "out-for-delivery", ready_for_pickup: "out-for-delivery",
  collected: "delivered", cancelled: "cancelled",
};
const seedStages: Record<Order["status"], FulfillmentStage> = {
  placed: "paid", processing: "paid", shipped: "in_transit_warehouse",
  "out-for-delivery": "in_transit_pickup", delivered: "collected", cancelled: "cancelled",
};

export function createSeedState(): FulfillmentState {
  return {
    version: 1, notifications: [],
    orders: seedOrders.map(order => {
      const product = products.find(p => p.id === order.productId)!;
      const stage = seedStages[order.status];
      const checkpoints = stage === "cancelled" ? ["paid", "cancelled"] as FulfillmentStage[]
        : STAGES.slice(0, STAGES.indexOf(stage) + 1);
      return {
        ...order, stage, paymentStatus: stage === "cancelled" ? "refunded" : "paid",
        paymentMethod: "bank-transfer", paymentReference: `DEMO-${order.id}`,
        checkoutKey: `seed-${order.id}`, customerName: "Demo Customer",
        customerEmail: "customer@demo.com", customerPhone: "08000000000",
        pickupPointId: "lagos-central", pickupCode: `MC-${order.id.toUpperCase()}`,
        items: [{ productId: product.id, name: product.name, image: product.images[0],
          quantity: order.quantity, unitPrice: order.total / order.quantity }],
        history: checkpoints.map((checkpoint, index) => ({
          id: `${order.id}-event-${index}`, stage: checkpoint,
          at: new Date(new Date(order.date).getTime() + index * 3600000).toISOString(),
          actorName: "Seeded demo record", actorRole: "demo",
          location: index < 2 ? "Vendor / factory" : index < 4 ? "Company warehouse" : PICKUP_POINTS[0].name,
          reference: `SEED-${order.id}-${index + 1}`, notes: "Illustrative demo checkpoint.",
          condition: "Good",
        })),
      };
    }),
  };
}

export function parseState(raw: string): FulfillmentState {
  const data: unknown = JSON.parse(raw);
  const candidate = data as FulfillmentState;
  if (!candidate || candidate.version !== 1 || !Array.isArray(candidate.orders) || !Array.isArray(candidate.notifications) ||
      candidate.orders.some(o => !o || typeof o.id !== "string" || !Array.isArray(o.items) ||
        !Array.isArray(o.history) || (!STAGES.includes(o.stage) && o.stage !== "cancelled"))) {
    throw new Error("Saved demo fulfillment data is invalid. Do not clear browser storage until any needed demo records have been exported.");
  }
  return candidate;
}

function notification(order: WorkflowOrder, title: string, message: string): OrderNotification {
  return {
    id: crypto.randomUUID(), customerId: order.customerId, orderId: order.id,
    title, message, createdAt: new Date().toISOString(), readAt: null,
  };
}

export function createPaidOrders(state: FulfillmentState, actor: User | null, input: CheckoutInput,
  catalog: { products: Product[]; vendors: Vendor[] } = { products, vendors }):
  { state: FulfillmentState; receipt: PaymentReceipt } {
  if (actor?.role !== "customer") throw new Error("Only a signed-in customer can complete demo payment.");
  if (!input.checkoutKey?.trim()) throw new Error("Missing checkout reference. Please reopen checkout.");
  const existing = state.orders.filter(o => o.checkoutKey === input.checkoutKey && o.customerId === actor.id);
  if (existing.length) return {
    state, receipt: { orderIds: existing.map(o => o.id), paymentReference: existing[0].paymentReference,
      total: existing.reduce((sum, o) => sum + o.total, 0) },
  };
  if (!input.items.length) throw new Error("Your cart is empty.");
  if (!["card", "bank-transfer", "ussd", "cash"].includes(input.paymentMethod)) throw new Error("Choose a payment method.");
  if (!PICKUP_POINTS.some(p => p.id === input.pickupPointId)) throw new Error("Choose a pickup point.");
  if (!input.recipient.fullName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.recipient.email) ||
      input.recipient.phone.trim().length < 10) throw new Error("Enter your name, a valid email, and a contact phone number.");
  const groups = new Map<string, WorkflowOrder["items"]>();
  for (const line of input.items) {
    const product = catalog.products.find(p => p.id === line.product.id);
    const listing = product?.vendorListings.find(v => v.vendorId === line.vendor.vendorId);
    if (!product || !listing || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > listing.stock) {
      throw new Error("One of the selected items is unavailable or exceeds the demo stock. Update your cart.");
    }
    const items = groups.get(listing.vendorId) ?? [];
    items.push({ productId: product.id, name: product.name, image: product.images[0],
      quantity: line.quantity, unitPrice: listing.price });
    groups.set(listing.vendorId, items);
  }
  const now = new Date().toISOString();
  const paymentReference = `DEMO-PAY-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const created: WorkflowOrder[] = [...groups].map(([vendorId, items]) => ({
    id: `ord-${crypto.randomUUID().slice(0, 8)}`, customerId: actor.id, vendorId,
    productId: items[0].productId, quantity: items.reduce((sum, item) => sum + item.quantity, 0),
    total: items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
    date: now, status: "placed", stage: "paid", paymentStatus: "paid", paymentMethod: input.paymentMethod,
    paymentReference, checkoutKey: input.checkoutKey,
    customerName: input.recipient.fullName.trim(), customerEmail: input.recipient.email.trim(),
    customerPhone: input.recipient.phone.trim(), pickupPointId: input.pickupPointId,
    ...(input.recipient.address ? { deliveryAddress: input.recipient.address.trim() } : {}),
    ...(input.recipient.city ? { deliveryCity: input.recipient.city.trim() } : {}),
    ...(input.recipient.state ? { deliveryState: input.recipient.state.trim() } : {}),
    pickupCode: `MC-${crypto.randomUUID().slice(0, 6).toUpperCase()}`, items,
    history: [{
      id: crypto.randomUUID(), stage: "paid", at: now, actorName: actor.name, actorRole: actor.role,
      location: catalog.vendors.find(v => v.id === vendorId)?.location ?? "Vendor / factory",
      reference: paymentReference, notes: `Demo ${input.paymentMethod} payment confirmed. No money was transferred.`,
    }],
  }));
  return {
    state: { ...state, orders: [...created, ...state.orders],
      notifications: [...created.map(order => notification(order, "Demo payment confirmed",
        `Order ${order.id} is paid and awaiting vendor dispatch.`)), ...state.notifications] },
    receipt: { orderIds: created.map(o => o.id), paymentReference, total: created.reduce((sum, o) => sum + o.total, 0) },
  };
}

export function advanceShipment(state: FulfillmentState, actor: User | null, id: string,
  target: FulfillmentStage, details: CheckpointInput): FulfillmentState {
  const order = state.orders.find(o => o.id === id);
  if (!order) throw new Error("Order not found.");
  const nextIndex = STAGES.indexOf(order.stage) + 1;
  if (order.stage === "cancelled" || !STAGES.includes(target) || STAGES[nextIndex] !== target) {
    throw new Error("This checkpoint is no longer next. Refresh the order; milestones cannot be skipped or repeated.");
  }
  const permitted = actor?.role === "admin" ||
    (target === "in_transit_warehouse" && actor?.role === "vendor" && actor.id === order.vendorId) ||
    (["at_warehouse", "in_transit_pickup"].includes(target) && actor?.role === "warehouse") ||
    (["ready_for_pickup", "collected"].includes(target) && actor?.role === "pickup");
  if (!permitted || !actor) throw new Error("Your role cannot record this checkpoint.");
  if (!details.location.trim() || !details.reference.trim() || !details.notes.trim()) {
    throw new Error("Fill in location, receipt/dispatch reference, and checkpoint notes.");
  }
  if (["at_warehouse", "ready_for_pickup"].includes(target) && !details.condition?.trim()) {
    throw new Error("Record the package condition on receipt.");
  }
  if (target === "collected" && (!details.recipientName?.trim() ||
      details.pickupCode?.trim().toUpperCase() !== order.pickupCode)) {
    throw new Error("Enter the recipient name and the customer's matching pickup code.");
  }
  const event = {
    id: crypto.randomUUID(), stage: target, at: new Date().toISOString(),
    actorName: actor.name, actorRole: actor.role, location: details.location.trim(),
    reference: details.reference.trim(), notes: details.notes.trim(),
    ...(details.condition ? { condition: details.condition.trim() } : {}),
    ...(details.recipientName ? { recipientName: details.recipientName.trim() } : {}),
  };
  const updated: WorkflowOrder = { ...order, stage: target, status: legacyStatus[target], history: [...order.history, event] };
  const point = PICKUP_POINTS.find(p => p.id === order.pickupPointId)!;
  const message = target === "ready_for_pickup"
    ? `Order ${id} has arrived at ${point.name}, ${point.address}. Bring your pickup code from order tracking.`
    : `Order ${id}: ${STAGE_LABELS[target]}. ${details.notes.trim()}`;
  return { ...state, orders: state.orders.map(o => o.id === id ? updated : o),
    notifications: [notification(order, STAGE_LABELS[target], message), ...state.notifications] };
}

export function cancelShipment(state: FulfillmentState, actor: User | null, id: string): FulfillmentState {
  const order = state.orders.find(o => o.id === id);
  if (!order) throw new Error("Order not found.");
  if (actor?.role !== "admin" && !(actor?.role === "customer" && order.customerId === actor.id)) {
    throw new Error("You cannot cancel another customer's order.");
  }
  if (order.stage !== "paid") throw new Error("Only orders awaiting vendor dispatch can be cancelled.");
  const updated: WorkflowOrder = { ...order, stage: "cancelled", status: "cancelled", paymentStatus: "refunded",
    history: [...order.history, {
      id: crypto.randomUUID(), stage: "cancelled", at: new Date().toISOString(), actorName: actor!.name,
      actorRole: actor!.role, location: "Vendor / factory", reference: order.paymentReference,
      notes: "Cancelled before dispatch. Demo refund recorded; no actual money moved.",
    }] };
  return { ...state, orders: state.orders.map(o => o.id === id ? updated : o),
    notifications: [notification(order, "Order cancelled", `Order ${id} cancelled. Demo payment marked refunded.`), ...state.notifications] };
}
