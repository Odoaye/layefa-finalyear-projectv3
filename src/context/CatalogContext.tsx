"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { createCatalogSeed } from "@/lib/catalog-seed";
import type { CatalogSettings, CatalogState, ContactMessage, ProductInput } from "@/types/catalog";
import type { Product, Vendor } from "@/types";

interface CatalogContextType extends CatalogState {
  isReady: boolean; storageError: string | null; visibleProducts: Product[];
  getVendorById: (id: string) => Vendor | undefined;
  addProduct: (input: ProductInput) => Promise<Product>;
  updateProduct: (id: string, input: ProductInput) => Promise<void>;
  removeProduct: (id: string) => Promise<void>;
  updatePrice: (id: string, price: number) => Promise<void>;
  setProductFlag: (id: string, flagged: boolean) => Promise<void>;
  setVendorStatus: (id: string, status: "approved" | "rejected" | "pending") => Promise<void>;
  setUserStatus: (id: string, status: "active" | "suspended") => Promise<void>;
  saveSettings: (settings: CatalogSettings) => Promise<void>;
  sendMessage: (input: Pick<ContactMessage, "name" | "email" | "phone" | "subject" | "message">) => Promise<string>;
  resolveMessage: (id: string) => Promise<void>;
  addReview: (productId: string, rating: number, comment: string) => Promise<void>;
  replyReview: (reviewId: string, reply: string) => Promise<void>;
}
const Context = createContext<CatalogContextType | undefined>(undefined);
export function CatalogProvider({ children }: { children: ReactNode }) {
  const { data, command, isReady, connectionError } = useAuth();
  // No local mock fallback after a failed database request.
  const state = data?.catalog ?? createCatalogSeed(false);
  const visibleProducts = state.products.filter(p => !state.flaggedProductIds.includes(p.id)).map(p => ({
    ...p, vendorListings: p.vendorListings.filter(v => state.vendorStatus[v.vendorId] !== "rejected" && state.userStatus[v.vendorId] !== "suspended"),
  })).filter(p => p.vendorListings.length > 0);
  return <Context.Provider value={{
    ...state, visibleProducts, isReady: isReady && !!data, storageError: connectionError,
    getVendorById: id => state.vendors.find(v => v.id === id),
    addProduct: input => command<Product>({ action: "addProduct", input }),
    updateProduct: (id, input) => command({ action: "updateProduct", id, input }),
    removeProduct: id => command({ action: "removeProduct", id }),
    updatePrice: (id, price) => command({ action: "updatePrice", id, price }),
    setProductFlag: (id, flagged) => command({ action: "setProductFlag", id, flagged }),
    setVendorStatus: (id, status) => command({ action: "setVendorStatus", id, status }),
    setUserStatus: (id, status) => command({ action: "setUserStatus", id, status }),
    saveSettings: input => command({ action: "saveSettings", input }),
    sendMessage: input => command<string>({ action: "sendMessage", input }),
    resolveMessage: id => command({ action: "resolveMessage", id }),
    addReview: (id, rating, comment) => command({ action: "addReview", id, rating, comment }),
    replyReview: (id, reply) => command({ action: "replyReview", id, reply }),
  }}>{children}</Context.Provider>;
}
export function useCatalog() {
  const context = useContext(Context);
  if (!context) throw new Error("useCatalog must be used within CatalogProvider");
  return context;
}
