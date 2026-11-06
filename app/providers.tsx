"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import { WishlistProvider } from "@/context/WishlistContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { useState } from "react";
import RouteAccess from "@/components/RouteAccess";
import { WorkflowProvider } from "@/context/WorkflowContext";
import { CatalogProvider } from "@/context/CatalogContext";

function AccountShoppingState({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  // Never share the previous account's cart/wishlist after sign-out or a role change.
  return (
    <CartProvider key={user?.id ?? "guest"}>
      <WishlistProvider>
        <RouteAccess>{children}</RouteAccess>
      </WishlistProvider>
    </CartProvider>
  );
}

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <ThemeProvider defaultTheme="light">
          <AuthProvider>
            <CatalogProvider>
            <WorkflowProvider>
              <AccountShoppingState>{children}</AccountShoppingState>
            </WorkflowProvider>
            </CatalogProvider>
          </AuthProvider>
        </ThemeProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
