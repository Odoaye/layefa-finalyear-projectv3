"use client";

import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";

/** Gate all shopping entry points, including product cards and vendor comparisons. */
export function useCustomerAction() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const { toast } = useToast();
  return () => {
    if (user?.role === "customer") return true;
    toast({
      title: "Customer account required",
      description: "Create an account or sign in as a customer to shop and save items.",
    });
    const next = pathname.startsWith("/dashboard/") ? pathname : "/dashboard/marketplace";
    router.push(`/login?role=customer&next=${encodeURIComponent(next)}`);
    return false;
  };
}
