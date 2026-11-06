"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Package, MapPin, Phone, Store, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import CustomerLayout from "@/layouts/CustomerLayout";
import OrderTimeline from "@/components/OrderTimeline";
import { useAuth } from "@/context/AuthContext";
import { useWorkflow } from "@/context/WorkflowContext";
import { useCatalog } from "@/context/CatalogContext";
import { formatPrice } from "@/data/mockData";
import { StageBadge, ErrorBanner, ListSkeleton, vendorName, pickupPoint } from "@/components/fulfillment/shared";

export default function OrderDetail() {
  const { getVendorById } = useCatalog();
  const params = useParams();
  const raw = params?.id;
  const id = decodeURIComponent(Array.isArray(raw) ? raw[0] ?? "" : raw ?? "");
  const { user } = useAuth();
  const { orders, isReady, storageError, cancelOrder } = useWorkflow();
  const [error, setError] = useState<string | null>(null);
  const order = orders.find(o => o.id === id && o.customerId === user?.id);

  if (!isReady) return <CustomerLayout><ListSkeleton /></CustomerLayout>;

  if (!order) {
    return (
      <CustomerLayout>
        <div className="text-center py-12">
          <Package className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="font-semibold">Order not found</p>
          <p className="text-sm text-muted-foreground mt-1">No order <span className="font-mono">{id}</span> belongs to this account.</p>
          {storageError && <div className="max-w-md mx-auto mt-3"><ErrorBanner message={storageError} /></div>}
          <Button asChild className="mt-4"><Link href="/dashboard/orders">View all orders</Link></Button>
        </div>
      </CustomerLayout>
    );
  }

  const pp = pickupPoint(order.pickupPointId);
  const doCancel = async () => {
    try { await cancelOrder(order.id); setError(null); } catch (e) { setError(e instanceof Error ? e.message : "Could not cancel this order."); }
  };

  return (
    <CustomerLayout>
      <div className="space-y-6">
        <div className="flex items-start gap-3">
          <Button asChild variant="ghost" size="sm" className="gap-1.5 shrink-0"><Link href="/dashboard/orders"><ArrowLeft className="w-4 h-4" /> Orders</Link></Button>
          <div className="min-w-0">
            <h1 className="text-xl font-bold break-all">Order #{order.id}</h1>
            <p className="text-sm text-muted-foreground">Paid (demo) on {new Date(order.date).toLocaleDateString("en-NG", { year: "numeric", month: "long", day: "numeric" })} · ref <span className="font-mono">{order.paymentReference}</span></p>
          </div>
        </div>
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
        {storageError && <ErrorBanner message={storageError} />}

        {order.stage === "ready_for_pickup" && (
          <div className="rounded-xl border-2 border-primary bg-primary/5 p-5 flex flex-col sm:flex-row sm:items-center gap-4" data-testid="pickup-ready">
            <KeyRound className="w-8 h-8 text-primary shrink-0" />
            <div className="flex-1">
              <p className="font-bold">Your package is ready at {pp?.name}</p>
              <p className="text-sm text-muted-foreground">{pp?.address}. Show this code and your name at the counter.</p>
            </div>
            <div className="text-center rounded-lg bg-background border border-border px-4 py-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Pickup code</p>
              <p className="font-mono text-2xl font-bold tracking-widest" data-testid="pickup-code">{order.pickupCode}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            <div className="bg-card border border-border rounded-xl p-5">
              <h3 className="font-bold mb-4">Items in this package</h3>
              <div className="space-y-3">
                {order.items.map(item => (
                  <div key={item.productId} className="flex gap-4">
                    {item.image && <img src={item.image} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{item.name}</p>
                      <p className="text-xs text-muted-foreground">Qty {item.quantity} × {formatPrice(item.unitPrice)}</p>
                    </div>
                    <p className="font-bold text-sm">{formatPrice(item.unitPrice * item.quantity)}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-card border border-border rounded-xl p-5">
              <h3 className="font-bold mb-5">Package journey</h3>
              <OrderTimeline stage={order.stage} history={order.history} />
            </div>
          </div>

          <div className="space-y-5">
            <div className="bg-card border border-border rounded-xl p-5 space-y-4">
              <div><p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1">Current stage</p><StageBadge stage={order.stage} /></div>
              <div><p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1">Sold by</p><p className="font-medium text-sm">{getVendorById(order.vendorId)?.name ?? "Vendor"}</p></div>
              <div className="border-t border-border pt-3 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Payment</span><span>{order.paymentMethod}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Status</span><span className="capitalize">{order.paymentStatus} (demo)</span></div>
                <div className="flex justify-between font-bold pt-1"><span>Total</span><span className="text-primary">{formatPrice(order.total)}</span></div>
              </div>
              {order.stage === "paid" && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" className="w-full text-destructive border-destructive/30 hover:bg-destructive/5" data-testid="btn-cancel-order">Cancel order</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Cancel this order?</AlertDialogTitle>
                      <AlertDialogDescription>Only possible before the vendor dispatches. A demo refund is recorded; no money moves.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep order</AlertDialogCancel>
                      <AlertDialogAction onClick={doCancel} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Cancel order</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
              {order.stage === "collected" && order.items[0] && (
                <Button asChild size="sm" className="w-full"><Link href={`/dashboard/product/${order.items[0].productId}`} data-testid="btn-reorder">Buy again</Link></Button>
              )}
            </div>

            <div className="bg-card border border-border rounded-xl p-5 space-y-3 text-sm">
              <h3 className="font-bold">Pickup & contact</h3>
              <div className="flex items-start gap-3"><Store className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" /><div><p className="font-medium">{pp?.name ?? order.pickupPointId}</p><p className="text-muted-foreground">{pp?.address}</p></div></div>
              <div className="flex items-start gap-3"><MapPin className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" /><div><p className="font-medium">{order.customerName}</p><p className="text-muted-foreground break-all">{order.customerEmail}</p></div></div>
              <div className="flex items-center gap-3"><Phone className="w-4 h-4 text-muted-foreground shrink-0" /><p className="text-muted-foreground">{order.customerPhone}</p></div>
              {order.stage !== "ready_for_pickup" && order.stage !== "collected" && order.stage !== "cancelled" && (
                <p className="text-xs rounded-md bg-muted p-2">Your pickup code appears here once the shop receives the package.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </CustomerLayout>
  );
}
