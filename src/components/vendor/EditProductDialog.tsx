"use client";

import { useState } from "react";
import { Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import ProductForm from "@/components/vendor/ProductForm";
import { useCatalog } from "@/context/CatalogContext";
import { useToast } from "@/hooks/use-toast";
import type { Product, VendorListing } from "@/types";
import type { ProductInput } from "@/types/catalog";

export default function EditProductDialog({ product, listing }: { product: Product; listing: VendorListing }) {
  const [open, setOpen] = useState(false);
  const { updateProduct } = useCatalog();
  const { toast } = useToast();
  const soleOwner = product.vendorListings.length === 1;
  const image = product.images[0];
  const initial: ProductInput = {
    name: product.name, category: product.category, description: product.description,
    price: listing.price, stock: listing.stock, shippingDays: listing.shippingDays,
    imageUrl: image && /^https?:\/\//i.test(image) ? image : "",
  };
  const save = async (input: ProductInput) => {
    // Shared products: send the existing shared details unchanged so only the listing fields differ.
    const payload = soleOwner ? input : { ...initial, imageUrl: initial.imageUrl || undefined, price: input.price, stock: input.stock, shippingDays: input.shippingDays };
    await updateProduct(product.id, payload);
    toast({ title: "Listing updated", description: product.name });
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={"Edit " + product.name} data-testid={"btn-edit-" + product.id}><Edit className="w-3.5 h-3.5" /></Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit listing</DialogTitle>
          <DialogDescription>{product.name}</DialogDescription>
        </DialogHeader>
        {open && <ProductForm initial={initial} detailsEditable={soleOwner} onSubmit={save} submitLabel="Save changes" />}
      </DialogContent>
    </Dialog>
  );
}
