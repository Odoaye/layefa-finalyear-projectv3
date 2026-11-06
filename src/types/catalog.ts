import type { Product, Review, Vendor } from "@/types";

export const CATALOG_KEY = "marketcompare.demo.catalog.v1";
export interface CatalogSettings {
  platformName: string; supportEmail: string; contactPhone: string;
  commissionRate: number; minWithdrawal: number; payoutSchedule: string;
  allowVendorRegistration: boolean; comparisonEnabled: boolean; budgetEnabled: boolean;
  reviewsEnabled: boolean; vendorAnalyticsEnabled: boolean;
}
export interface ContactMessage {
  id: string; customerId?: string; name: string; email: string; phone?: string;
  subject: string; message: string; createdAt: string; resolvedAt: string | null;
}
export interface ProductInput {
  name: string; category: string; description: string; price: number; stock: number;
  shippingDays: number; imageUrl?: string;
}
export interface CatalogState {
  version: 1; products: Product[]; vendors: Vendor[]; reviews: Review[];
  flaggedProductIds: string[]; vendorStatus: Record<string, "pending" | "approved" | "rejected">;
  userStatus: Record<string, "active" | "suspended">; settings: CatalogSettings;
  messages: ContactMessage[]; reviewReplies: Record<string, string>;
}
