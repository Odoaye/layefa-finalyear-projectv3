"use client";

import React, { createContext, useContext, ReactNode } from 'react';
import { Product } from '../types';
import { useCustomerAction } from "@/hooks/use-customer-action";
import { useMockShoppingState } from "@/hooks/use-mock-shopping-state";
import { useCatalog } from "@/context/CatalogContext";

interface WishlistContextType {
  items: Product[];
  addToWishlist: (product: Product) => void;
  removeFromWishlist: (productId: string) => void;
  isInWishlist: (productId: string) => boolean;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [savedItems, setItems] = useMockShoppingState<Product>("wishlist");
  const { visibleProducts } = useCatalog();
  const items = savedItems.map(saved => visibleProducts.find(p => p.id === saved.id)).filter((p): p is Product => !!p);
  const requireCustomer = useCustomerAction();

  const addToWishlist = (product: Product) => {
    if (!requireCustomer()) return;
    setItems(currentItems => {
      if (!currentItems.find(item => item.id === product.id)) {
        return [...currentItems, product];
      }
      return currentItems;
    });
  };

  const removeFromWishlist = (productId: string) => {
    setItems(currentItems => currentItems.filter(item => item.id !== productId));
  };

  const isInWishlist = (productId: string) => {
    return items.some(item => item.id === productId);
  };

  return (
    <WishlistContext.Provider value={{ items, addToWishlist, removeFromWishlist, isInWishlist }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (context === undefined) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return context;
}
