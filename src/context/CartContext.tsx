"use client";

import React, { createContext, useContext, ReactNode } from 'react';
import { Product, VendorListing } from '../types';
import { useCustomerAction } from "@/hooks/use-customer-action";
import { useToast } from "@/hooks/use-toast";
import { useMockShoppingState } from "@/hooks/use-mock-shopping-state";
import { useCatalog } from "@/context/CatalogContext";

interface CartItem {
  product: Product;
  vendor: VendorListing;
  quantity: number;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (product: Product, vendor: VendorListing, quantity?: number) => void;
  removeFromCart: (productId: string, vendorId: string) => void;
  updateQuantity: (productId: string, vendorId: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [savedItems, setItems] = useMockShoppingState<CartItem>("cart");
  const { visibleProducts } = useCatalog();
  const items = savedItems.map(item => {
    const product = visibleProducts.find(p => p.id === item.product.id);
    const listing = product?.vendorListings.find(v => v.vendorId === item.vendor.vendorId);
    return product && listing ? { ...item, product, vendor: listing } : item;
  });
  const requireCustomer = useCustomerAction();
  const { toast } = useToast();

  const addToCart = (product: Product, vendor: VendorListing, quantity = 1) => {
    if (!requireCustomer()) return;
    const currentListing = visibleProducts.find(p => p.id === product.id)?.vendorListings.find(v => v.vendorId === vendor.vendorId);
    const alreadyInCart = items.find(i => i.product.id === product.id && i.vendor.vendorId === vendor.vendorId)?.quantity ?? 0;
    if (!currentListing || !Number.isInteger(quantity) || quantity < 1 || quantity + alreadyInCart > currentListing.stock) {
      toast({ title: "Item not added", description: "This listing is unavailable or the requested quantity exceeds its stock.", variant: "destructive" });
      return;
    }
    vendor = currentListing;
    setItems(currentItems => {
      const existingItem = currentItems.find(
        item => item.product.id === product.id && item.vendor.vendorId === vendor.vendorId
      );

      if (existingItem) {
        return currentItems.map(item =>
          item === existingItem
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }

      return [...currentItems, { product, vendor, quantity }];
    });
    toast({ title: "Added to cart", description: `${product.name} is in your demo cart.` });
  };

  const removeFromCart = (productId: string, vendorId: string) => {
    setItems(currentItems => 
      currentItems.filter(item => !(item.product.id === productId && item.vendor.vendorId === vendorId))
    );
  };

  const updateQuantity = (productId: string, vendorId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId, vendorId);
      return;
    }
    const listing = visibleProducts.find(p => p.id === productId)?.vendorListings.find(v => v.vendorId === vendorId);
    if (!listing || !Number.isInteger(quantity) || quantity > listing.stock) {
      toast({ title: "Quantity not changed", description: "This listing is unavailable or does not have enough stock.", variant: "destructive" });
      return;
    }
    setItems(currentItems =>
      currentItems.map(item =>
        item.product.id === productId && item.vendor.vendorId === vendorId
          ? { ...item, quantity }
          : item
      )
    );
  };

  const clearCart = () => setItems([]);

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = items.reduce((sum, item) => sum + (item.vendor.price * item.quantity), 0);

  return (
    <CartContext.Provider value={{
      items,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      totalItems,
      totalPrice
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
