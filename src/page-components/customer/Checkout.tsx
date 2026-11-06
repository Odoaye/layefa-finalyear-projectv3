"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle, CreditCard, Truck, MapPin, Store, Landmark, Smartphone, Wallet, ShieldCheck } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import CustomerLayout from "@/layouts/CustomerLayout";
import { useCart } from "@/context/CartContext";
import { useWorkflow } from "@/context/WorkflowContext";
import { formatPrice } from "@/data/mockData";
import { useCatalog } from "@/context/CatalogContext";
import { useAuth } from "@/context/AuthContext";
import { PICKUP_POINTS, type PaymentReceipt, type CheckoutInput } from "@/types/fulfillment";
import { ErrorBanner } from "@/components/fulfillment/shared";

const PAYMENT_METHODS = [
  { value: "card", label: "Debit/Credit Card", hint: "Simulated card approval", icon: CreditCard },
  { value: "bank-transfer", label: "Bank Transfer", hint: "Simulated transfer receipt", icon: Landmark },
  { value: "ussd", label: "USSD", hint: "Simulated USSD prompt", icon: Smartphone },
  { value: "cash", label: "Cash (demo)", hint: "Simulated cash payment receipt", icon: Wallet },
] as const;

const schema = z.object({
  fullName: z.string().min(2, "Full name required"),
  email: z.string().email("Valid email required"),
  phone: z.string().min(10, "Valid phone required"),
  address: z.string().min(10, "Full address required"),
  city: z.string().min(2, "City required"),
  state: z.string().min(2, "State required"),
  deliveryMethod: z.enum(["standard", "express", "same-day"]),
  paymentMethod: z.enum(["card", "bank-transfer", "ussd", "cash"]),
  pickupPointId: z.string().min(1, "Choose a pickup shop"),
});
type FormData = z.infer<typeof schema>;
type PayStep = "review" | "pay" | "done";

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `ck_${Date.now()}_${Math.random().toString(36).slice(2)}`);

export default function Checkout() {
  const { user } = useAuth();
  const { getVendorById } = useCatalog();
  const router = useRouter();
  const { items, totalPrice, clearCart } = useCart();
  const { placePaidOrders, isReady, storageError } = useWorkflow();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [payStep, setPayStep] = useState<PayStep>("review");
  const [pending, setPending] = useState<FormData | null>(null);
  const [receipt, setReceipt] = useState<PaymentReceipt | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const checkoutKey = useRef<string>(newKey());
  const submitting = useRef(false);

  useEffect(() => {
    if (items.length === 0 && !receipt) router.push("/dashboard/cart");
  }, [items, router, receipt]);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: user?.name ?? "", email: user?.email ?? "", phone: user?.phone ?? "", address: user?.address ?? "", city: "", state: "", deliveryMethod: "standard", paymentMethod: "card", pickupPointId: "" },
  });

  const onSubmit = (data: FormData) => {
    setPending(data); setPayError(null); setPayStep("review"); setDialogOpen(true);
  };

  const method = PAYMENT_METHODS.find(m => m.value === pending?.paymentMethod);
  const pickup = PICKUP_POINTS.find(p => p.id === pending?.pickupPointId);

  const pay = async () => {
    if (!pending || submitting.current || receipt) return;
    submitting.current = true;
    setPayError(null);
    const snapshot: CheckoutInput["items"] = items.map(i => ({ product: i.product, vendor: i.vendor, quantity: i.quantity }));
    try {
      const result = await placePaidOrders({
        checkoutKey: checkoutKey.current,
        items: snapshot,
        recipient: { fullName: pending.fullName, email: pending.email, phone: pending.phone, address: pending.address, city: pending.city, state: pending.state },
        paymentMethod: pending.paymentMethod,
        pickupPointId: pending.pickupPointId,
      });
      setReceipt(result);
      setPayStep("done");
      clearCart();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "Demo payment could not be recorded.");
      submitting.current = false;
    }
  };

  const closeDialog = (open: boolean) => {
    if (open) return;
    if (receipt) { router.push(receipt.orderIds.length === 1 ? `/dashboard/orders/${receipt.orderIds[0]}` : "/dashboard/orders"); return; }
    setDialogOpen(false); // cancel before pay: no mutation
  };

  if (items.length === 0 && !receipt) {
    return <CustomerLayout><div className="p-12 text-center text-muted-foreground">Redirecting to cart...</div></CustomerLayout>;
  }

  const vendorCount = new Set(items.map(i => i.vendor.vendorId)).size;

  return (
    <CustomerLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Checkout</h1>
        <p className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">Demo checkout only. Use dummy details. Payment is simulated in your browser; no money moves and no card details are collected.</p>
        {storageError && <ErrorBanner message={storageError} />}
        {receipt && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-900/20 p-4 text-sm">
            <p className="font-semibold">Demo payment recorded.</p>
            <div className="flex flex-wrap gap-2 mt-2">{receipt.orderIds.map(id => <Link key={id} href={`/dashboard/orders/${id}`} className="font-mono text-primary underline">{id}</Link>)}</div>
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                <div className="bg-card border border-border rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-4"><MapPin className="w-5 h-5 text-primary" /><h3 className="font-bold">Shipping & Contact</h3></div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField control={form.control} name="fullName" render={({ field }) => (
                      <FormItem><FormLabel>Full Name</FormLabel><FormControl><Input data-testid="input-name" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="email" render={({ field }) => (
                      <FormItem><FormLabel>Email</FormLabel><FormControl><Input data-testid="input-email" type="email" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="phone" render={({ field }) => (
                      <FormItem><FormLabel>Phone</FormLabel><FormControl><Input data-testid="input-phone" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="city" render={({ field }) => (
                      <FormItem><FormLabel>City</FormLabel><FormControl><Input data-testid="input-city" placeholder="Lagos" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="address" render={({ field }) => (
                      <FormItem className="sm:col-span-2"><FormLabel>Street Address</FormLabel><FormControl><Input data-testid="input-address" placeholder="123 Adeola Odeku Street" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="state" render={({ field }) => (
                      <FormItem><FormLabel>State</FormLabel><FormControl><Input data-testid="input-state" placeholder="Lagos State" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                  </div>
                </div>

                <div className="bg-card border border-border rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-1"><Store className="w-5 h-5 text-primary" /><h3 className="font-bold">Pickup Shop</h3></div>
                  <p className="text-xs text-muted-foreground mb-4">Packages travel vendor → company warehouse → this shop. Collect with your pickup code.</p>
                  <FormField control={form.control} name="pickupPointId" render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <RadioGroup value={field.value} onValueChange={field.onChange} className="grid grid-cols-1 sm:grid-cols-2 gap-2" aria-label="Pickup shop">
                          {PICKUP_POINTS.map(p => (
                            <label key={p.id} className="flex items-start gap-3 border border-border rounded-lg p-3 cursor-pointer hover:border-primary transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5">
                              <RadioGroupItem value={p.id} className="mt-0.5" data-testid={`pickup-${p.id}`} />
                              <span><span className="block text-sm font-semibold">{p.name}</span><span className="block text-xs text-muted-foreground">{p.address}</span></span>
                            </label>
                          ))}
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="bg-card border border-border rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-4"><Truck className="w-5 h-5 text-primary" /><h3 className="font-bold">Delivery Speed</h3></div>
                  <FormField control={form.control} name="deliveryMethod" render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <RadioGroup value={field.value} onValueChange={field.onChange} className="space-y-2">
                          {[
                            { value: "standard", label: "Standard to pickup shop (3-5 days)", price: "FREE" },
                            { value: "express", label: "Express to pickup shop (1-2 days)", price: "Demo" },
                            { value: "same-day", label: "Same day (Lagos only)", price: "Demo" },
                          ].map(opt => (
                            <label key={opt.value} className="flex items-center justify-between border border-border rounded-lg p-3 cursor-pointer hover:border-primary transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5">
                              <div className="flex items-center gap-2">
                                <RadioGroupItem value={opt.value} data-testid={`delivery-${opt.value}`} />
                                <span className="text-sm font-medium">{opt.label}</span>
                              </div>
                              <span className={`text-sm font-bold ${opt.price === "FREE" ? "text-green-600" : "text-muted-foreground"}`}>{opt.price}</span>
                            </label>
                          ))}
                        </RadioGroup>
                      </FormControl>
                    </FormItem>
                  )} />
                </div>

                <div className="bg-card border border-border rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-4"><CreditCard className="w-5 h-5 text-primary" /><h3 className="font-bold">Payment Method (simulated)</h3></div>
                  <FormField control={form.control} name="paymentMethod" render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <RadioGroup value={field.value} onValueChange={field.onChange} className="grid grid-cols-1 sm:grid-cols-2 gap-2" aria-label="Payment method">
                          {PAYMENT_METHODS.map(opt => {
                            const Icon = opt.icon;
                            return (
                              <label key={opt.value} className="flex items-center gap-3 border border-border rounded-lg p-3 cursor-pointer hover:border-primary transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5">
                                <RadioGroupItem value={opt.value} data-testid={`payment-${opt.value}`} />
                                <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
                                <span><span className="block text-sm font-medium">{opt.label}</span><span className="block text-xs text-muted-foreground">{opt.hint}</span></span>
                              </label>
                            );
                          })}
                        </RadioGroup>
                      </FormControl>
                    </FormItem>
                  )} />
                </div>

                <Button data-testid="btn-place-order" type="submit" size="lg" className="w-full" disabled={!isReady || !!receipt}>
                  {isReady ? `Review & pay (demo) — ${formatPrice(totalPrice)}` : "Loading order storage..."}
                </Button>
              </form>
            </Form>
          </div>

          <div>
            <div className="bg-card border border-border rounded-xl p-5 sticky top-24">
              <h3 className="font-bold mb-4">Order Summary</h3>
              <div className="space-y-3 mb-4">
                {items.map(item => (
                  <div key={`${item.product.id}-${item.vendor.vendorId}`} className="flex gap-3">
                    <img src={item.product.images[0]} alt="" className="w-12 h-12 rounded-lg object-cover" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium line-clamp-2">{item.product.name}</p>
                      <p className="text-xs text-muted-foreground">Qty: {item.quantity} · {getVendorById(item.vendor.vendorId)?.name ?? item.vendor.vendorId}</p>
                    </div>
                    <p className="text-sm font-bold shrink-0">{formatPrice(item.vendor.price * item.quantity)}</p>
                  </div>
                ))}
              </div>
              {vendorCount > 1 && <p className="text-xs rounded-md bg-muted p-2 mb-3">{vendorCount} vendors: you will get one tracked package per vendor.</p>}
              <div className="border-t border-border pt-3 space-y-1.5">
                <div className="flex justify-between text-sm"><span className="text-muted-foreground">Subtotal</span><span>{formatPrice(totalPrice)}</span></div>
                <div className="flex justify-between text-sm"><span className="text-muted-foreground">Pickup delivery</span><span className="text-green-600">FREE</span></div>
                <div className="flex justify-between font-bold pt-1"><span>Total</span><span className="text-primary">{formatPrice(totalPrice)}</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={closeDialog}>
        <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto" data-testid="payment-dialog">
          <ol className="flex gap-1.5 mb-1" aria-label="Payment steps">
            {(["review", "pay", "done"] as PayStep[]).map((s, i) => (
              <li key={s} aria-current={payStep === s ? "step" : undefined} className={`h-1 flex-1 rounded-full ${(["review", "pay", "done"] as PayStep[]).indexOf(payStep) >= i ? "bg-primary" : "bg-muted"}`} />
            ))}
          </ol>
          {payStep === "review" && pending && (
            <>
              <DialogHeader><DialogTitle>Review your order</DialogTitle><DialogDescription>Check the details before the simulated payment.</DialogDescription></DialogHeader>
              <dl className="text-sm grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                <dt className="text-muted-foreground">Recipient</dt><dd>{pending.fullName}</dd>
                <dt className="text-muted-foreground">Contact</dt><dd className="break-all">{pending.phone} · {pending.email}</dd>
                <dt className="text-muted-foreground">Pickup shop</dt><dd>{pickup?.name}<span className="block text-xs text-muted-foreground">{pickup?.address}</span></dd>
                <dt className="text-muted-foreground">Payment</dt><dd>{method?.label}</dd>
                <dt className="text-muted-foreground">Items</dt><dd>{items.reduce((n, i) => n + i.quantity, 0)} from {vendorCount} vendor{vendorCount > 1 ? "s" : ""}</dd>
                <dt className="font-semibold">Total</dt><dd className="font-bold text-primary">{formatPrice(totalPrice)}</dd>
              </dl>
              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
                <Button onClick={() => setPayStep("pay")} data-testid="btn-review-continue">Continue to payment</Button>
              </DialogFooter>
            </>
          )}
          {payStep === "pay" && pending && (
            <>
              <DialogHeader><DialogTitle>{method?.label} (demo)</DialogTitle><DialogDescription>No real payment provider is used. Pressing the button records a simulated paid order.</DialogDescription></DialogHeader>
              <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-center">
                <ShieldCheck className="w-8 h-8 text-primary mx-auto mb-2" aria-hidden="true" />
                <p className="text-sm text-muted-foreground">Amount</p>
                <p className="text-2xl font-bold">{formatPrice(totalPrice)}</p>
              </div>
              {payError && <ErrorBanner message={payError} />}
              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setPayStep("review")}>Back</Button>
                <Button onClick={pay} disabled={submitting.current || !isReady} data-testid="btn-paid-demo">Paid (demo)</Button>
              </DialogFooter>
            </>
          )}
          {payStep === "done" && receipt && (
            <>
              <DialogHeader>
                <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mx-auto mb-2"><CheckCircle className="w-7 h-7 text-emerald-600" /></div>
                <DialogTitle className="text-center">Congratulations, you have paid (demo)</DialogTitle>
                <DialogDescription className="text-center">Simulated payment ref <span className="font-mono">{receipt.paymentReference}</span> · {formatPrice(receipt.total)}</DialogDescription>
              </DialogHeader>
              <div className="space-y-2">
                <p className="text-sm font-medium">{receipt.orderIds.length > 1 ? `Your order was split into ${receipt.orderIds.length} packages:` : "Your order:"}</p>
                {receipt.orderIds.map(id => (
                  <Button key={id} asChild variant="outline" className="w-full justify-between">
                    <Link href={`/dashboard/orders/${id}`} data-testid={`btn-track-${id}`}><span className="font-mono">{id}</span><span>Track order</span></Link>
                  </Button>
                ))}
              </div>
              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => router.push("/dashboard/marketplace")} data-testid="btn-continue-shopping">Continue shopping</Button>
                <Button onClick={() => router.push(`/dashboard/orders/${receipt.orderIds[0]}`)} data-testid="btn-track-order">Track order</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </CustomerLayout>
  );
}
