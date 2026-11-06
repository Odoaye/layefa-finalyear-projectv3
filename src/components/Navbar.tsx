"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingCart, Heart, Search, Sun, Moon, User, LogOut, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { dashboardForRole } from "@/lib/role-navigation";
import OrderNotifications from "@/components/OrderNotifications";
import { useCatalog } from "@/context/CatalogContext";

export default function Navbar() {
  const { settings } = useCatalog();
  const router = useRouter();
  const setLocation = (path: string) => router.push(path);
  const [searchQuery, setSearchQuery] = useState("");
  const { totalItems } = useCart();
  const { items: wishlistItems } = useWishlist();
  const { user, isAuthenticated, logout, data } = useAuth();
  const workspace = data?.workspace;
  const isCustomer = isAuthenticated && user?.role === "customer";
  const { theme, setTheme } = useTheme();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setLocation(`/dashboard/marketplace?q=${encodeURIComponent(searchQuery)}`);
    }
  };

  const getDashboardLink = () => {
    return dashboardForRole(user?.role);
  };

  return (
    <nav className="sticky top-0 z-50 bg-background border-b border-border shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Logo */}
          <Link href="/" aria-label={`${settings.platformName} home`}>
            <div className="flex items-center gap-2 cursor-pointer shrink-0" data-testid="navbar-logo">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <span className="text-primary-foreground font-bold text-sm">MC</span>
              </div>
              <span className="font-bold text-lg text-foreground hidden sm:block">{settings.platformName === "MarketCompare" ? <>Market<span className="text-primary">Compare</span></> : settings.platformName}</span>
            </div>
          </Link>

          {/* Search */}
          <form onSubmit={handleSearch} className="flex-1 max-w-xl hidden md:flex">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                data-testid="navbar-search"
                aria-label="Search products and vendors"
                placeholder="Search products, vendors..."
                className="pl-9 w-full"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
          </form>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            <OrderNotifications />
            {/* Theme toggle */}
            <Button
              data-testid="theme-toggle"
              className="hidden md:inline-flex"
              variant="ghost"
              size="icon"
              aria-label="Toggle theme"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>

            {/* Wishlist */}
            {isCustomer && (
              <Link href="/dashboard/wishlist" aria-label="Wishlist" className="hidden sm:inline-flex">
                <Button tabIndex={-1} data-testid="navbar-wishlist" variant="ghost" size="icon" className="relative">
                  <Heart className="w-4 h-4" />
                  {wishlistItems.length > 0 && (
                    <Badge className="absolute -top-1 -right-1 h-4 min-w-4 px-1 text-[10px]">{wishlistItems.length}</Badge>
                  )}
                </Button>
              </Link>
            )}

            {/* Cart */}
            {isCustomer && (
              <Link href="/dashboard/cart" aria-label="Cart">
                <Button tabIndex={-1} data-testid="navbar-cart" variant="ghost" size="icon" className="relative">
                  <ShoppingCart className="w-4 h-4" />
                  {totalItems > 0 && (
                    <Badge className="absolute -top-1 -right-1 h-4 min-w-4 px-1 text-[10px]">{totalItems}</Badge>
                  )}
                </Button>
              </Link>
            )}

            {/* Auth */}
            {isAuthenticated ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button data-testid="user-menu" variant="ghost" size="sm" className="flex items-center gap-2" aria-label="Account menu">
                    <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-xs font-bold">
                      {user?.name?.charAt(0) ?? "U"}
                    </div>
                    <span className="hidden sm:block text-sm">{user?.name}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem onClick={() => setLocation(getDashboardLink())}>
                    <LayoutDashboard className="w-4 h-4 mr-2" /> Dashboard
                  </DropdownMenuItem>
                  {user?.role === "customer" && (
                    <DropdownMenuItem onClick={() => setLocation("/dashboard/profile")}>
                      <User className="w-4 h-4 mr-2" /> Profile
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => { logout(); setLocation("/"); }} className="text-destructive">
                    <LogOut className="w-4 h-4 mr-2" /> Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="flex items-center gap-2">
                <Button asChild data-testid="navbar-login" variant="ghost" size="sm"><Link href="/login">Sign in</Link></Button>
                <Button asChild data-testid="navbar-register" size="sm"><Link href="/register">Create account</Link></Button>
              </div>
            )}

          </div>
        </div>
      </div>
      {workspace && (
        <div data-testid="text-workspace-notice" className={`border-t border-border px-4 py-1 text-center text-[11px] ${workspace === "demo" ? "bg-amber-500/10 text-amber-700 dark:text-amber-300" : "bg-primary/5 text-muted-foreground"}`}>
          {workspace === "demo"
            ? "Demo workspace: shared public demo records. Payments are simulated."
            : "Live workspace: records persist to your personal account. Payments are simulated."}
        </div>
      )}
    </nav>
  );
}
