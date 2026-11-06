"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { categories } from "@/data/mockData";
import type { ProductInput } from "@/types/catalog";
import type { ReactNode } from "react";

const schema = z.object({
  name: z.string().trim().min(3, "Use at least 3 characters"),
  category: z.string().min(1, "Choose a category"),
  description: z.string().trim().min(20, "Describe the product in at least 20 characters"),
  price: z.coerce.number({ invalid_type_error: "Enter a price" }).positive("Price must be above zero"),
  stock: z.coerce.number().int("Whole numbers only").min(0, "Stock cannot be negative"),
  shippingDays: z.coerce.number().int("Whole days only").min(1, "At least 1 day"),
  imageUrl: z.string().trim().refine(v => !v || /^https?:\/\//i.test(v), "Use an http or https link").optional(),
});
type Values = z.input<typeof schema>;

interface Props {
  initial?: ProductInput;
  /** When false, only price/stock/shipping are editable (shared product). */
  detailsEditable?: boolean;
  submitLabel: ReactNode;
  onSubmit: (input: ProductInput) => Promise<void>;
}

export default function ProductForm({ initial, detailsEditable = true, submitLabel, onSubmit }: Props) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initial?.name ?? "", category: initial?.category ?? "", description: initial?.description ?? "",
      price: initial?.price ?? ("" as unknown as number), stock: initial?.stock ?? ("" as unknown as number),
      shippingDays: initial?.shippingDays ?? 3, imageUrl: initial?.imageUrl ?? "",
    },
  });
  const submit = form.handleSubmit(async values => {
    const parsed = schema.parse(values);
    try {
      await onSubmit({ ...parsed, imageUrl: parsed.imageUrl || undefined });
    } catch (error) {
      form.setError("root", { message: error instanceof Error ? error.message : "Could not save this product." });
    }
  });
  const locked = !detailsEditable;
  return (
    <Form {...form}>
      <form onSubmit={submit} className="space-y-5">
        {locked && (
          <p className="text-xs rounded-lg bg-muted p-3 text-muted-foreground" data-testid="text-shared-product">
            Other vendors also sell this product, so its name, category, description and image are shared. You can change your own price, stock and shipping time.
          </p>
        )}
        <FormField control={form.control} name="name" render={({ field }) => (
          <FormItem><FormLabel>Product Name</FormLabel><FormControl><Input data-testid="input-product-name" disabled={locked} placeholder="iPhone 15 Pro 256GB" {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="category" render={({ field }) => (
          <FormItem><FormLabel>Category</FormLabel>
            <Select onValueChange={field.onChange} value={field.value} disabled={locked}>
              <FormControl><SelectTrigger data-testid="select-category"><SelectValue placeholder="Select category" /></SelectTrigger></FormControl>
              <SelectContent>{categories.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
            </Select><FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="description" render={({ field }) => (
          <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea data-testid="input-description" disabled={locked} rows={4} placeholder="Describe the product..." {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="imageUrl" render={({ field }) => (
          <FormItem><FormLabel>Image URL (optional)</FormLabel>
            <FormControl><Input data-testid="input-image-url" disabled={locked} placeholder="https://..." {...field} /></FormControl>
            <FormDescription>Paste a link to an image hosted elsewhere. File upload is not available in this demo; a placeholder image is shown if left blank.</FormDescription>
            <FormMessage />
          </FormItem>
        )} />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField control={form.control} name="price" render={({ field }) => (
            <FormItem><FormLabel>Price (₦)</FormLabel><FormControl><Input data-testid="input-price" placeholder="450000" type="number" min={1} {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="stock" render={({ field }) => (
            <FormItem><FormLabel>Stock Qty</FormLabel><FormControl><Input data-testid="input-stock" placeholder="10" type="number" min={0} step={1} {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="shippingDays" render={({ field }) => (
            <FormItem><FormLabel>Shipping Days</FormLabel><FormControl><Input data-testid="input-shipping" placeholder="3" type="number" min={1} step={1} {...field} /></FormControl><FormMessage /></FormItem>
          )} />
        </div>
        {form.formState.errors.root && <p role="alert" className="text-sm text-destructive" data-testid="text-form-error">{form.formState.errors.root.message}</p>}
        <Button data-testid="btn-submit-product" type="submit" className="gap-2" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Saving..." : submitLabel}
        </Button>
      </form>
    </Form>
  );
}
