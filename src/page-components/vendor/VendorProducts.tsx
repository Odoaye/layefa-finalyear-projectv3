"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Plus, Search, Trash2, Star, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import VendorLayout from "@/layouts/VendorLayout";
import ConfirmAction from "@/components/ConfirmAction";
import EditProductDialog from "@/components/vendor/EditProductDialog";
import { formatPrice } from "@/data/mockData";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/CatalogContext";

export default function VendorProducts() {
  const { user } = useAuth();
  const { products, isReady, removeProduct, flaggedProductIds, vendorStatus } = useCatalog();
  const [search, setSearch] = useState("");

  const vendorProducts = products.filter(p => p.vendorListings.some(l => l.vendorId === user?.id));
  const filtered = vendorProducts.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
  const status = user ? vendorStatus[user.id] : undefined;

  return (
    <VendorLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold">My Products</h1>
            <p className="text-muted-foreground text-sm">{vendorProducts.length} products listed</p>
          </div>
          <Link href="/vendor/products/add">
            <Button data-testid="btn-add-product" className="gap-2"><Plus className="w-4 h-4" /> Add Product</Button>
          </Link>
        </div>

        {status && status !== "approved" && (
          <p className="text-sm rounded-xl border border-amber-300 bg-amber-50 text-amber-800 p-3" data-testid="text-vendor-status">
            {status === "rejected" ? "Your shop was rejected by the admin. Listings are hidden from customers and cannot be changed." : "Your shop is awaiting admin approval. Your listings are saved and visible, and will show as unverified until approved."}
          </p>
        )}

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input data-testid="search-products" placeholder="Search your products..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
        </div>

        {!isReady ? (
          <div className="space-y-2">{[0, 1, 2].map(i => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 bg-card border border-border rounded-xl">
            <Package className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
            <p className="font-medium">{vendorProducts.length === 0 ? "You have no listings yet" : "No products match your search"}</p>
            {vendorProducts.length === 0 && <Link href="/vendor/products/add"><Button variant="outline" className="mt-3" data-testid="btn-add-first">Add your first product</Button></Link>}
          </div>
        ) : (
          <div className="bg-card border border-border rounded-xl overflow-x-auto">
            <table className="w-full" data-testid="products-table">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Product</th>
                  <th className="text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3 hidden sm:table-cell">Category</th>
                  <th className="text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Price</th>
                  <th className="text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3 hidden sm:table-cell">Stock</th>
                  <th className="text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3 hidden sm:table-cell">Rating</th>
                  <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((product, i) => {
                  const myListing = product.vendorListings.find(l => l.vendorId === user?.id);
                  if (!myListing) return null;
                  const isCheapest = myListing.price === Math.min(...product.vendorListings.map(l => l.price));
                  const flagged = flaggedProductIds.includes(product.id);
                  const shared = product.vendorListings.length > 1;
                  return (
                    <motion.tr key={product.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }}
                      className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors"
                      data-testid={"product-row-" + product.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img src={product.images[0] || "/product-placeholder.svg"} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0"
                            onError={e => { e.currentTarget.src = "/product-placeholder.svg"; }} />
                          <div>
                            <p className="font-medium text-sm line-clamp-1">{product.name}</p>
                            {flagged && <Badge variant="destructive" className="text-[10px] h-4 px-1.5">Flagged by admin</Badge>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center hidden sm:table-cell">
                        <Badge variant="outline" className="text-[10px]">{product.category}</Badge>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="font-bold text-sm">{formatPrice(myListing.price)}</span>
                        {isCheapest && <div className="flex items-center justify-center mt-0.5"><Badge className="text-[10px] px-1.5 h-4">Lowest</Badge></div>}
                      </td>
                      <td className="px-4 py-3 text-center hidden sm:table-cell">
                        <span className={"text-sm font-medium " + (myListing.stock < 5 ? "text-amber-600" : "text-muted-foreground")}>{myListing.stock}</span>
                      </td>
                      <td className="px-4 py-3 text-center hidden sm:table-cell">
                        <div className="flex items-center justify-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span className="text-sm">{product.avgRating ? product.avgRating.toFixed(1) : "-"}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <EditProductDialog product={product} listing={myListing} />
                          <ConfirmAction
                            trigger={<Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" aria-label={"Remove " + product.name} data-testid={"btn-delete-" + product.id}><Trash2 className="w-3.5 h-3.5" /></Button>}
                            title="Remove your listing?"
                            description={shared ? "Only your offer for " + product.name + " is removed. Other vendors keep selling it." : product.name + " will be removed from the marketplace."}
                            confirmLabel="Remove listing" successTitle="Listing removed" destructive
                            onConfirm={() => removeProduct(product.id)} />
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </VendorLayout>
  );
}
