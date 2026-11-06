"use client";
import { formatWorkflowText } from "@/lib/format-workflow-text";

import Link from "next/link";
import { motion } from "framer-motion";
import { Clock, Bell } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import CustomerLayout from "@/layouts/CustomerLayout";
import { useAuth } from "@/context/AuthContext";
import { useWorkflow } from "@/context/WorkflowContext";
import { useCatalog } from "@/context/CatalogContext";
import { formatPrice } from "@/data/mockData";
import { STAGES, STAGE_LABELS, type FulfillmentStage } from "@/types/fulfillment";
import { StageBadge, EmptyState, ListSkeleton, ErrorBanner, vendorName, pickupPoint, fmtDateTime } from "@/components/fulfillment/shared";

const TABS: ("all" | FulfillmentStage)[] = ["all", ...STAGES, "cancelled"];

export default function Orders() {
  const { getVendorById } = useCatalog();
  const { user } = useAuth();
  const { orders, notifications, isReady, storageError, markNotificationRead } = useWorkflow();
  const [activeTab, setActiveTab] = useState<"all" | FulfillmentStage>("all");
  const [error, setError] = useState<string | null>(null);

  const mine = useMemo(() => orders.filter(o => o.customerId === user?.id).sort((a, b) => b.date.localeCompare(a.date)), [orders, user?.id]);
  const myNotes = useMemo(() => notifications.filter(n => n.customerId === user?.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [notifications, user?.id]);
  const unread = myNotes.filter(n => !n.readAt).length;
  const filtered = activeTab === "all" ? mine : mine.filter(o => o.stage === activeTab);

  const markRead = async (id: string) => {
    try { await markNotificationRead(id); } catch (e) { setError(e instanceof Error ? e.message : "Could not update notification."); }
  };

  return (
    <CustomerLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">My Orders</h1>
          <p className="text-muted-foreground text-sm">{mine.length} paid package{mine.length === 1 ? "" : "s"} · vendor → warehouse → pickup shop</p>
        </div>
        {storageError && <ErrorBanner message={storageError} />}
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        {myNotes.length > 0 && (
          <section className="bg-card border border-border rounded-xl p-4" aria-labelledby="notif-title">
            <div className="flex items-center gap-2 mb-3">
              <Bell className="w-4 h-4 text-primary" />
              <h2 id="notif-title" className="font-bold text-sm">Package updates</h2>
              {unread > 0 && <span className="text-[11px] rounded-full bg-primary text-primary-foreground px-2 py-0.5 font-semibold">{unread} unread</span>}
            </div>
            <ul className="divide-y divide-border max-h-72 overflow-y-auto">
              {myNotes.map(n => (
                <li key={n.id} className={`py-2.5 flex flex-col sm:flex-row sm:items-center gap-2 ${n.readAt ? "opacity-70" : ""}`}>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{!n.readAt && <span className="inline-block w-2 h-2 rounded-full bg-primary mr-2 align-middle" aria-label="Unread" />}{formatWorkflowText(n.title)}</p>
                    <p className="text-xs text-muted-foreground">{formatWorkflowText(n.message)} · {fmtDateTime(n.createdAt)}</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                      <Link href={`/dashboard/orders/${n.orderId}`} onClick={() => { if (!n.readAt) markRead(n.id); }}>Track {n.orderId}</Link>
                    </Button>
                    {!n.readAt && <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => markRead(n.id)}>Mark read</Button>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar" role="tablist">
          {TABS.map(tab => (
            <button key={tab} role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)} data-testid={`tab-${tab}`}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${activeTab === tab ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>
              {tab === "all" ? "All Orders" : STAGE_LABELS[tab]}
            </button>
          ))}
        </div>

        {!isReady ? <ListSkeleton /> : filtered.length === 0 ? (
          <EmptyState title={mine.length === 0 ? "No orders yet" : "No orders at this stage"}
            body={mine.length === 0 ? "Compare vendor prices, add to cart and place an order to start tracking a package." : "Try another stage filter."}
            action={mine.length === 0 ? <Button asChild><Link href="/dashboard/marketplace">Browse marketplace</Link></Button> : undefined} />
        ) : (
          <div className="space-y-3">
            {filtered.map((order, i) => {
              const first = order.items[0];
              return (
                <motion.div key={order.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.04 }}
                  className="bg-card border border-border rounded-xl p-4" data-testid={`order-${order.id}`}>
                  <div className="flex items-start gap-4">
                    {first?.image && <img src={first.image} alt="" className="w-16 h-16 rounded-lg object-cover shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 mb-1">
                        <p className="font-semibold text-sm line-clamp-1">{first?.name}{order.items.length > 1 ? ` +${order.items.length - 1} more` : ""}</p>
                        <StageBadge stage={order.stage} />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        <span className="font-mono">#{order.id}</span>
                        <span>{getVendorById(order.vendorId)?.name ?? "Vendor"}</span>
                        <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" />{new Date(order.date).toLocaleDateString("en-NG", { month: "short", day: "numeric", year: "numeric" })}</span>
                        <span>{pickupPoint(order.pickupPointId)?.name}</span>
                      </div>
                      <div className="mt-2 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <p className="font-bold text-primary text-sm">{formatPrice(order.total)}</p>
                        <Button asChild size="sm" variant="outline"><Link href={`/dashboard/orders/${order.id}`} data-testid={`btn-view-order-${order.id}`}>Track</Link></Button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
