"use client";

import { useRouter } from "next/navigation";
import { Plus, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import VendorLayout from "@/layouts/VendorLayout";
import ProductForm from "@/components/vendor/ProductForm";
import { useCatalog } from "@/context/CatalogContext";
import { useToast } from "@/hooks/use-toast";
import type { ProductInput } from "@/types/catalog";

export default function AddProduct() {
  const router = useRouter();
  const { toast } = useToast();
  const { addProduct, isReady } = useCatalog();

  const onSubmit = async (input: ProductInput) => {
    const product = await addProduct(input);
    toast({ title: "Product saved", description: product.name + " is listed in your shop." });
    router.push("/vendor/products");
  };

  return (
    <VendorLayout>
      <div className="space-y-6 max-w-2xl">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.push("/vendor/products")} data-testid="btn-back">
            <ArrowLeft className="w-4 h-4 mr-1" /> Products
          </Button>
          <h1 className="text-2xl font-bold">Add New Product</h1>
        </div>
        <div className="bg-card border border-border rounded-xl p-6">
          {!isReady ? <p className="text-sm text-muted-foreground">Loading catalog...</p> : (
            <ProductForm onSubmit={onSubmit} submitLabel={<><Plus className="w-4 h-4" /> Add Product to Marketplace</>} />
          )}
        </div>
      </div>
    </VendorLayout>
  );
}
