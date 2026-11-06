import { z } from "zod";
import { categories } from "@/data/mockData";
import { advanceShipment, cancelShipment, createPaidOrders } from "@/lib/fulfillment-engine";
import type { CheckoutInput } from "@/types/fulfillment";
import type { Product } from "@/types";
import { loadStore, saveStore, transaction, type Identity } from "./database";

const idSchema = z.string().min(1).max(150);
const productSchema = z.object({
  name: z.string().trim().min(3).max(200), description: z.string().trim().min(20).max(5000),
  category: z.string().refine(value => categories.some(c => c.name === value)),
  price: z.number().finite().positive().max(1e10), stock: z.number().int().min(0).max(1e6),
  shippingDays: z.number().int().min(1).max(365),
  imageUrl: z.union([z.literal(""), z.string().url().regex(/^https?:\/\//i).max(2000)]).optional(),
});
const settingsSchema = z.object({
  platformName: z.string().trim().min(1).max(100), supportEmail: z.string().email().max(200),
  contactPhone: z.string().trim().min(1).max(80), commissionRate: z.number().min(0).max(100),
  minWithdrawal: z.number().min(0).max(1e10), payoutSchedule: z.string().trim().min(1).max(80),
  allowVendorRegistration: z.boolean(), comparisonEnabled: z.boolean(), budgetEnabled: z.boolean(),
  reviewsEnabled: z.boolean(), vendorAnalyticsEnabled: z.boolean(),
});
const checkpointSchema = z.object({
  location: z.string().trim().min(1).max(500), reference: z.string().trim().min(1).max(200),
  notes: z.string().trim().min(1).max(2000), condition: z.string().max(200).optional(),
  recipientName: z.string().max(200).optional(), pickupCode: z.string().max(100).optional(),
});
const checkoutSchema = z.object({
  checkoutKey: z.string().min(8).max(150),
  items: z.array(z.object({
    product: z.object({ id: idSchema }), vendor: z.object({ vendorId: idSchema }),
    quantity: z.number().int().min(1).max(1e6),
  })).min(1).max(100),
  recipient: z.object({
    fullName: z.string().trim().min(2).max(150), email: z.string().email().max(200),
    phone: z.string().trim().min(10).max(40), address: z.string().max(500).optional(),
    city: z.string().max(150).optional(), state: z.string().max(150).optional(),
  }),
  paymentMethod: z.enum(["card", "bank-transfer", "ussd", "cash"]), pickupPointId: idSchema,
});
const commandSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("addProduct"), input: productSchema }),
  z.object({ action: z.literal("updateProduct"), id: idSchema, input: productSchema }),
  z.object({ action: z.literal("removeProduct"), id: idSchema }),
  z.object({ action: z.literal("updatePrice"), id: idSchema, price: z.number().finite().positive().max(1e10) }),
  z.object({ action: z.literal("setProductFlag"), id: idSchema, flagged: z.boolean() }),
  z.object({ action: z.literal("setVendorStatus"), id: idSchema, status: z.enum(["approved", "rejected", "pending"]) }),
  z.object({ action: z.literal("setUserStatus"), id: idSchema, status: z.enum(["active", "suspended"]) }),
  z.object({ action: z.literal("saveSettings"), input: settingsSchema }),
  z.object({ action: z.literal("sendMessage"), input: z.object({
    name: z.string().trim().min(2).max(150), email: z.string().email().max(200), phone: z.string().max(40).optional(),
    subject: z.string().trim().min(1).max(200), message: z.string().trim().min(20).max(5000),
  }) }),
  z.object({ action: z.literal("resolveMessage"), id: idSchema }),
  z.object({ action: z.literal("addReview"), id: idSchema, rating: z.number().int().min(1).max(5), comment: z.string().trim().min(10).max(5000) }),
  z.object({ action: z.literal("replyReview"), id: idSchema, reply: z.string().trim().min(2).max(5000) }),
  z.object({ action: z.literal("placePaidOrders"), input: checkoutSchema }),
  z.object({ action: z.literal("advanceOrder"), id: idSchema,
    target: z.enum(["paid", "in_transit_warehouse", "at_warehouse", "in_transit_pickup", "ready_for_pickup", "collected", "cancelled"]),
    input: checkpointSchema }),
  z.object({ action: z.literal("cancelOrder"), id: idSchema }),
  z.object({ action: z.literal("markNotificationRead"), id: idSchema }),
  z.object({ action: z.literal("updateProfile"), input: z.object({
    name: z.string().trim().min(2).max(150), email: z.string().trim().email().max(200),
    phone: z.string().trim().max(40).optional(), address: z.string().trim().max(500).optional(),
    shopName: z.string().trim().max(150).optional(), description: z.string().trim().max(2000).optional(),
  }) }),
]);
export type Command = z.infer<typeof commandSchema>;

export async function executeCommand(actor: Identity | null, raw: unknown) {
  const command = commandSchema.parse(raw);
  if (!actor && command.action !== "sendMessage") throw new Error("Sign in before making changes.");
  // Anonymous visitors may enter real contact details while browsing sample inventory.
  // Never expose those messages through the public demo administrator.
  const workspace = actor?.workspace ?? "live";
  return transaction(workspace, async db => {
    // Recheck suspension under the workspace lock, including in-flight requests.
    if (actor) {
      const check = await db.query("select suspended from public.mc_profiles where auth_id=$1", [actor.authId]);
      if (!check.rows.length || check.rows[0].suspended) throw new Error("Account unavailable or suspended.");
    }
    const store = await loadStore(db, workspace);
    const c = store.catalog;
    const user = actor?.user;
    const requireRole = (role: string) => {
      if (user?.role !== role) throw new Error(`This action requires ${role} access.`);
    };
    const vendor = () => {
      requireRole("vendor");
      if (c.vendorStatus[user!.id] === "rejected") throw new Error("Your shop is rejected. Contact the administrator.");
      return user!.id;
    };
    const ownProduct = (id: string) => {
      const vendorId = vendor();
      const product = c.products.find(p => p.id === id);
      if (!product?.vendorListings.some(v => v.vendorId === vendorId)) throw new Error("Listing not found for your shop.");
      return product;
    };
    let result: unknown = null;
    switch (command.action) {
      case "addProduct": {
        const vendorId = vendor();
        const input = command.input;
        const product: Product = {
          id: `p-${crypto.randomUUID()}`, name: input.name, description: input.description,
          category: input.category, specs: {}, images: [input.imageUrl || "/product-placeholder.svg"],
          tags: [], avgRating: 0, reviewCount: 0,
          vendorListings: [{ vendorId, price: input.price, stock: input.stock, shippingDays: input.shippingDays }],
        };
        c.products.unshift(product); result = product; break;
      }
      case "updateProduct": {
        const p = ownProduct(command.id), input = command.input;
        if (p.vendorListings.length === 1) Object.assign(p, {
          name: input.name, description: input.description, category: input.category, images: [input.imageUrl || p.images[0]],
        });
        else if (input.name !== p.name || input.description !== p.description || input.category !== p.category ||
          input.imageUrl && input.imageUrl !== p.images[0]) throw new Error("Shared product details cannot be changed by one vendor.");
        Object.assign(p.vendorListings.find(v => v.vendorId === user!.id)!, {
          price: input.price, stock: input.stock, shippingDays: input.shippingDays,
        }); break;
      }
      case "removeProduct": {
        const p = ownProduct(command.id);
        p.vendorListings = p.vendorListings.filter(v => v.vendorId !== user!.id);
        c.products = c.products.filter(p => p.vendorListings.length); break;
      }
      case "updatePrice":
        ownProduct(command.id).vendorListings.find(v => v.vendorId === user!.id)!.price = command.price; break;
      case "setProductFlag":
        requireRole("admin");
        if (!c.products.some(p => p.id === command.id)) throw new Error("Product not found.");
        c.flaggedProductIds = [...c.flaggedProductIds.filter(id => id !== command.id), ...(command.flagged ? [command.id] : [])]; break;
      case "setVendorStatus": {
        requireRole("admin");
        const v = c.vendors.find(v => v.id === command.id);
        if (!v) throw new Error("Vendor not found.");
        v.isVerified = command.status === "approved"; c.vendorStatus[v.id] = command.status; break;
      }
      case "setUserStatus": {
        requireRole("admin");
        const updated = await db.query("update public.mc_profiles set suspended=$1 where workspace=$2 and id=$3 and role in ('customer','vendor') returning id",
          [command.status === "suspended", workspace, command.id]);
        if (!updated.rowCount) throw new Error("Account not found.");
        c.userStatus[command.id] = command.status; break;
      }
      case "saveSettings": requireRole("admin"); c.settings = command.input; break;
      case "sendMessage": {
        const id = `MSG-${crypto.randomUUID()}`;
        c.messages.unshift({ ...command.input, id, ...(user ? { customerId: user.id } : {}),
          createdAt: new Date().toISOString(), resolvedAt: null });
        result = id; break;
      }
      case "resolveMessage": {
        requireRole("admin");
        const m = c.messages.find(m => m.id === command.id);
        if (!m) throw new Error("Message not found.");
        m.resolvedAt = new Date().toISOString(); break;
      }
      case "addReview": {
        requireRole("customer");
        if (!c.settings.reviewsEnabled) throw new Error("Reviews are disabled.");
        if (!store.workflow.orders.some(o => o.customerId === user!.id && o.stage === "collected" && o.items.some(i => i.productId === command.id))) {
          throw new Error("Collect your order before reviewing this product.");
        }
        const p = c.products.find(p => p.id === command.id);
        const id = `review-${user!.id}-${command.id}`;
        if (!p || c.reviews.some(r => r.id === id)) throw new Error("Product unavailable or already reviewed.");
        c.reviews.push({ id, productId: p.id, userName: user!.name, rating: command.rating, comment: command.comment, date: new Date().toISOString() });
        const all = c.reviews.filter(r => r.productId === p.id);
        p.reviewCount = all.length; p.avgRating = all.reduce((sum, r) => sum + r.rating, 0) / all.length; break;
      }
      case "replyReview": {
        const vendorId = vendor();
        const review = c.reviews.find(r => r.id === command.id);
        if (!review || !c.products.find(p => p.id === review.productId)?.vendorListings.some(v => v.vendorId === vendorId)) {
          throw new Error("This review does not belong to a product in your shop.");
        }
        c.reviewReplies[`${review.id}:${vendorId}`] = command.reply; break;
      }
      case "placePaidOrders": {
        requireRole("customer");
        const existing = store.workflow.orders.some(o => o.customerId === user!.id && o.checkoutKey === command.input.checkoutKey);
        const visible = c.products.filter(p => !c.flaggedProductIds.includes(p.id)).map(p => ({
          ...p, vendorListings: p.vendorListings.filter(v => c.vendorStatus[v.vendorId] !== "rejected" && c.userStatus[v.vendorId] !== "suspended"),
        }));
        // Collapse duplicate cart lines before checking/reserving stock.
        const quantities = new Map<string, number>();
        for (const line of command.input.items) {
          const key = `${line.product.id}:${line.vendor.vendorId}`;
          quantities.set(key, (quantities.get(key) ?? 0) + line.quantity);
        }
        if (!existing) for (const [key, quantity] of quantities) {
          const listing = visible.flatMap(p => p.vendorListings.map(v => ({ key: `${p.id}:${v.vendorId}`, v }))).find(v => v.key === key)?.v;
          if (!listing || quantity > listing.stock) throw new Error("Insufficient stock. Update your cart.");
        }
        const paid = createPaidOrders(store.workflow, user!, command.input as CheckoutInput, { products: visible, vendors: c.vendors });
        store.workflow = paid.state; result = paid.receipt;
        if (!existing) for (const p of c.products) for (const v of p.vendorListings) v.stock -= quantities.get(`${p.id}:${v.vendorId}`) ?? 0;
        break;
      }
      case "advanceOrder":
        store.workflow = advanceShipment(store.workflow, user!, command.id, command.target, command.input); break;
      case "cancelOrder": {
        const order = store.workflow.orders.find(o => o.id === command.id);
        store.workflow = cancelShipment(store.workflow, user!, command.id);
        if (order) for (const line of order.items) {
          const listing = c.products.find(p => p.id === line.productId)?.vendorListings.find(v => v.vendorId === order.vendorId);
          if (listing) listing.stock += line.quantity;
        } break;
      }
      case "markNotificationRead": {
        const n = store.workflow.notifications.find(n => n.id === command.id && n.customerId === user?.id);
        if (!n) throw new Error("Notification not found.");
        n.readAt ??= new Date().toISOString(); break;
      }
      case "updateProfile": {
        if (!user || !["customer", "vendor"].includes(user.role)) throw new Error("Sign in to a customer or vendor account.");
        if (command.input.email.toLowerCase() !== user.email.toLowerCase()) {
          throw new Error("Your sign-in email cannot be changed here. Keep the current email and update your other details.");
        }
        const updated = { ...user, ...command.input, id: user.id, role: user.role };
        await db.query("update public.mc_profiles set profile=$1::jsonb where auth_id=$2", [JSON.stringify(updated), actor!.authId]);
        if (user.role === "vendor") {
          const v = c.vendors.find(v => v.id === user.id);
          if (v) Object.assign(v, { name: updated.shopName || updated.name, location: updated.address || "", description: updated.description || "" });
        }
        result = updated; break;
      }
    }
    // New vendors get a persisted shop row, without granting staff privileges.
    if (user?.role === "vendor" && !c.vendors.some(v => v.id === user.id)) {
      c.vendors.push({ id: user.id, name: user.shopName || user.name, location: user.address || "",
        description: user.description || "", logo: "/product-placeholder.svg", rating: 0,
        avgRating: 0, totalSales: 0, isVerified: false, joinedDate: new Date().toISOString() });
      c.vendorStatus[user.id] = "pending";
    }
    await saveStore(db, workspace, store);
    return result;
  });
}
