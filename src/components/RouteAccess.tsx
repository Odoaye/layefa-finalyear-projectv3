"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth, type StaffRole } from "@/context/AuthContext";
import { dashboardForRole } from "@/lib/role-navigation";
import { useCatalog } from "@/context/CatalogContext";
import AdminLogin from "@/page-components/auth/AdminLogin";
import { Button } from "@/components/ui/button";

const publicCustomerRoutes = ["/dashboard/marketplace", "/dashboard/compare", "/dashboard/budget"];

/**
 * Demo navigation guard, NOT server-side security. Replace with Supabase auth
 * and authorization when backend integration is explicitly requested.
 */
export default function RouteAccess({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const { user, isReady, logout } = useAuth();
  const { settings, isReady: catalogReady } = useCatalog();
  const adminRoute = pathname === "/admin" || pathname.startsWith("/admin/");
  const warehouseRoute = pathname === "/warehouse" || pathname.startsWith("/warehouse/");
  const pickupRoute = pathname === "/pickup" || pathname.startsWith("/pickup/");
  const staffRole: StaffRole | null = adminRoute ? "admin" : warehouseRoute ? "warehouse" : pickupRoute ? "pickup" : null;
  const vendorRoute = pathname === "/vendor" || pathname.startsWith("/vendor/");
  const privateCustomerRoute = (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) &&
    !publicCustomerRoutes.includes(pathname) && !/^\/dashboard\/product\/[^/]+\/?$/.test(pathname);
  const requiredRole = vendorRoute ? "vendor" : privateCustomerRoute ? "customer" : null;
  const needsSignIn = isReady && !user && !!requiredRole;
  const loginPath = `/login?role=${requiredRole ?? "customer"}&next=${encodeURIComponent(pathname)}`;

  useEffect(() => {
    if (needsSignIn) router.replace(loginPath);
  }, [needsSignIn, router, loginPath]);

  if (!isReady || !catalogReady || needsSignIn) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground" role="status">Loading MarketCompare...</div>;
  }
  if (staffRole && user?.role !== staffRole) return <AdminLogin staffRole={staffRole} />;
  const disabledFeature =
    (pathname === "/dashboard/compare" && !settings.comparisonEnabled) ||
    (pathname === "/dashboard/budget" && !settings.budgetEnabled) ||
    (pathname === "/vendor/analytics" && !settings.vendorAnalyticsEnabled) ||
    (pathname === "/register/vendor" && !settings.allowVendorRegistration);
  if (disabledFeature) return (
    <main className="mx-auto max-w-lg p-8 text-center">
      <h1 className="text-xl font-bold">This feature is currently disabled</h1>
      <p className="mt-3 text-muted-foreground">The main admin can enable it again in platform settings.</p>
      <Button asChild className="mt-5"><Link href="/">Back to browsing</Link></Button>
    </main>
  );
  if (requiredRole && user?.role !== requiredRole) {
    const dashboard = dashboardForRole(user?.role);
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-background">
        <div className="max-w-md space-y-5 text-center">
          <h1 className="text-2xl font-bold">This area is for {requiredRole}s</h1>
          <p className="text-muted-foreground">You are signed in as a {user?.role}. Customer, vendor, main admin, warehouse, and pickup accounts have separate dashboards.</p>
          <Button asChild className="w-full"><Link href={dashboard}>Go to my dashboard</Link></Button>
          <Button variant="outline" asChild className="w-full"><Link href="/">Browse products</Link></Button>
          <Button variant="ghost" className="w-full" onClick={() => { logout(); router.replace(loginPath); }}>Sign in with a different account</Button>
        </div>
      </main>
    );
  }
  return children;
}
