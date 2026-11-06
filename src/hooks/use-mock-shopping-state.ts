"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";

/**
 * Tab-local mock shopping data. The surrounding providers are keyed by user id
 * so switching accounts cannot read or overwrite another account's items.
 */
export function useMockShoppingState<T>(collection: "cart" | "wishlist") {
  const { user } = useAuth();
  const { toast } = useToast();
  const key = user?.role === "customer" ? `marketcompare.mock.${collection}.${user.id}` : null;
  const [loadError, setLoadError] = useState(false);
  const [items, setItems] = useState<T[]>(() => {
    if (!key || typeof window === "undefined") return [];
    try {
      const raw = sessionStorage.getItem(key);
      const data: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!key) return;
    try {
      sessionStorage.setItem(key, JSON.stringify(items));
    } catch {
      setLoadError(true);
    }
  }, [key, items]);

  useEffect(() => {
    if (loadError) {
      toast({
        title: "Browser storage unavailable",
        description: `Your demo ${collection} will only last until this page reloads. Allow site storage to keep it in this tab.`,
      });
    }
  }, [loadError, collection, toast]);
  return [items, setItems] as const;
}
