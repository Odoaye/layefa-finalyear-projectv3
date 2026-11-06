import { products, vendors, reviews } from "@/data/mockData";
import type { CatalogState } from "@/types/catalog";

export const createCatalogSeed = (demo = true): CatalogState => ({
  version: 1, products: demo ? products : [], vendors: demo ? vendors : [], reviews: demo ? reviews : [],
  flaggedProductIds: [], userStatus: {}, reviewReplies: {}, messages: [],
  vendorStatus: demo ? Object.fromEntries(vendors.map(v => [v.id, v.isVerified ? "approved" : "pending"])) : {},
  settings: {
    platformName: "MarketCompare", supportEmail: "support@marketcompare.ng", contactPhone: "+234 800 MARKET",
    commissionRate: 2.5, minWithdrawal: 5000, payoutSchedule: "Weekly (Fridays)",
    allowVendorRegistration: true, comparisonEnabled: true, budgetEnabled: true,
    reviewsEnabled: true, vendorAnalyticsEnabled: true,
  },
});
