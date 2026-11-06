import type { Order, Product, VendorListing } from "@/types";

export type FulfillmentStage = "paid" | "in_transit_warehouse" | "at_warehouse" | "in_transit_pickup" | "ready_for_pickup" | "collected" | "cancelled";
export const STAGES: FulfillmentStage[] = ["paid", "in_transit_warehouse", "at_warehouse", "in_transit_pickup", "ready_for_pickup", "collected"];
export const STAGE_LABELS: Record<FulfillmentStage, string> = {
  paid: "Payment confirmed · Vendor / factory",
  in_transit_warehouse: "On the way to company warehouse",
  at_warehouse: "Received at company warehouse",
  in_transit_pickup: "On the way to pickup point",
  ready_for_pickup: "Ready for customer pickup",
  collected: "Collected by customer",
  cancelled: "Cancelled",
};
export const STAGE_SHORT_LABELS: Record<FulfillmentStage, string> = {
  paid: "Paid", in_transit_warehouse: "To warehouse", at_warehouse: "At warehouse",
  in_transit_pickup: "To pickup", ready_for_pickup: "Ready for pickup",
  collected: "Collected", cancelled: "Cancelled",
};
export const PICKUP_POINTS = [
  { id: "lagos-central", name: "MarketCompare Ikeja Pickup Shop", address: "12 Demo Market Road, Ikeja, Lagos" },
  { id: "abuja-central", name: "MarketCompare Abuja Pickup Shop", address: "8 Demo Market Road, Wuse, Abuja" },
];
export interface ShipmentEvent {
  id: string;
  stage: FulfillmentStage;
  at: string;
  actorName: string;
  actorRole: string;
  location: string;
  reference: string;
  notes: string;
  condition?: string;
  recipientName?: string;
}
export interface WorkflowOrder extends Order {
  stage: FulfillmentStage;
  paymentStatus: "paid" | "refunded";
  paymentMethod: string;
  paymentReference: string;
  checkoutKey: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress?: string;
  deliveryCity?: string;
  deliveryState?: string;
  pickupPointId: string;
  pickupCode: string;
  items: { productId: string; name: string; image: string; quantity: number; unitPrice: number }[];
  history: ShipmentEvent[];
}
export interface OrderNotification {
  id: string;
  customerId: string;
  orderId: string;
  title: string;
  message: string;
  createdAt: string;
  readAt: string | null;
}
export interface CheckoutInput {
  checkoutKey: string;
  items: { product: Product; vendor: VendorListing; quantity: number }[];
  recipient: { fullName: string; email: string; phone: string; address?: string; city?: string; state?: string };
  paymentMethod: "card" | "bank-transfer" | "ussd" | "cash";
  pickupPointId: string;
}
export interface PaymentReceipt { orderIds: string[]; paymentReference: string; total: number }
export interface CheckpointInput {
  location: string;
  reference: string;
  notes: string;
  condition?: string;
  recipientName?: string;
  pickupCode?: string;
}
