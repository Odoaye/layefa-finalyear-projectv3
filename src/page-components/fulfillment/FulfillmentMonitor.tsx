"use client";

import { useMemo, useState } from "react";
import { Search, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import AdminLayout from "@/layouts/AdminLayout";
import OrderTimeline from "@/components/OrderTimeline";
import { useWorkflow } from "@/context/WorkflowContext";
import { formatPrice } from "@/data/mockData";
import { STAGES, STAGE_LABELS, type FulfillmentStage, type WorkflowOrder, type CheckpointInput } from "@/types/fulfillment";
import { ACTION_LABEL, NEXT_STAGE, CheckpointDialog, EmptyState, ErrorBanner, ListSkeleton, OrderRow, StatPill, fmtDateTime } from "@/components/fulfillment/shared";

export default function FulfillmentMonitor() {
  const { orders, isReady, storageError, advanceOrder, cancelOrder } = useWorkflow();
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState<"all" | FulfillmentStage>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [active, setActive] = useState<{ order: WorkflowOrder; target: FulfillmentStage } | null>(null);
  const [cancelling, setCancelling] = useState<WorkflowOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const list = useMemo(() => orders
    .filter(o => stage === "all" || o.stage === stage)
    .filter(o => !query || [o.id, o.customerName, o.customerEmail, o.vendorId, o.paymentReference, ...o.items.map(i => i.name)].join(" ").toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date)), [orders, stage, query]);

  const events = useMemo(() => orders.flatMap(o => o.history.map(e => ({ ...e, orderId: o.id }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 25), [orders]);

  const submit = async (order: WorkflowOrder, target: FulfillmentStage, input: CheckpointInput) => {
    await advanceOrder(order.id, target, input);
    setFlash(`${order.id}: ${ACTION_LABEL[target]} recorded by admin.`);
  };
  const doCancel = async () => {
    if (!cancelling) return;
    try { await cancelOrder(cancelling.id); setFlash(`${cancelling.id} cancelled (demo refund).`); } catch (e) { setError(e instanceof Error ? e.message : "Could not cancel."); }
    setCancelling(null);
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Shipments monitor</h1>
          <p className="text-sm text-muted-foreground">Every paid demo package and checkpoint. Admin can record any next checkpoint with the same validation.</p>
        </div>
        {storageError && <ErrorBanner message={storageError} />}
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
        {flash && <div role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 dark:bg-emerald-900/20 p-3 text-sm flex justify-between gap-2"><span>{flash}</span><button className="text-xs underline" onClick={() => setFlash(null)}>Dismiss</button></div>}

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[...STAGES, "cancelled" as FulfillmentStage].map(s => <StatPill key={s} label={STAGE_LABELS[s]} value={orders.filter(o => o.stage === s).length} />)}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search id, customer, vendor, item, payment ref" className="pl-9" value={query} onChange={e => setQuery(e.target.value)} data-testid="search-shipments" />
          </div>
          <Select value={stage} onValueChange={v => setStage(v as "all" | FulfillmentStage)}>
            <SelectTrigger className="sm:w-64" data-testid="filter-stage"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stages</SelectItem>
              {[...STAGES, "cancelled" as FulfillmentStage].map(s => <SelectItem key={s} value={s}>{STAGE_LABELS[s]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 space-y-3">
            {!isReady ? <ListSkeleton /> : list.length === 0 ? (
              <EmptyState title={orders.length === 0 ? "No paid orders yet" : "No orders match"} body={orders.length === 0 ? "Orders appear once a customer completes demo checkout." : "Adjust the search or stage filter."} />
            ) : list.map(o => {
              const next = NEXT_STAGE[o.stage];
              const expanded = open === o.id;
              return (
                <OrderRow key={o.id} order={o} actions={<>
                  <span className="text-sm font-bold self-center mr-1">{formatPrice(o.total)}</span>
                  {next && <Button size="sm" onClick={() => setActive({ order: o, target: next })} data-testid={`btn-admin-advance-${o.id}`}>{ACTION_LABEL[next]}</Button>}
                  {o.stage === "paid" && <Button size="sm" variant="outline" className="text-destructive border-destructive/30" onClick={() => setCancelling(o)}>Cancel</Button>}
                  <Button size="sm" variant="ghost" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : o.id)}>
                    Audit {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </Button>
                </>}>
                  {expanded && (
                    <div className="mt-4 border-t border-border pt-4">
                      <p className="text-xs text-muted-foreground mb-3">Payment {o.paymentMethod} · ref <span className="font-mono">{o.paymentReference}</span> · pickup code <span className="font-mono font-semibold">{o.pickupCode}</span></p>
                      <OrderTimeline stage={o.stage} history={o.history} />
                    </div>
                  )}
                </OrderRow>
              );
            })}
          </div>

          <aside className="bg-card border border-border rounded-xl p-4 h-fit">
            <h2 className="font-bold text-sm mb-3">Latest checkpoint events</h2>
            {events.length === 0 ? <p className="text-sm text-muted-foreground">No events recorded yet.</p> : (
              <ol className="space-y-3">
                {events.map(e => (
                  <li key={`${e.orderId}-${e.id}`} className="text-xs border-l-2 border-primary/40 pl-3">
                    <p className="font-semibold">{STAGE_LABELS[e.stage]}</p>
                    <p className="text-muted-foreground"><span className="font-mono">{e.orderId}</span> · {e.actorName} ({e.actorRole})</p>
                    <p className="text-muted-foreground">{fmtDateTime(e.at)} · {e.location}</p>
                  </li>
                ))}
              </ol>
            )}
          </aside>
        </div>
      </div>

      <CheckpointDialog key={active ? `${active.order.id}-${active.target}` : "none"} order={active?.order ?? null} target={active?.target ?? null}
        onClose={() => setActive(null)} onSubmit={submit} />
      <AlertDialog open={!!cancelling} onOpenChange={o => { if (!o) setCancelling(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel order {cancelling?.id}?</AlertDialogTitle>
            <AlertDialogDescription>Allowed only while paid and not yet dispatched. Records a demo refund.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction onClick={doCancel} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Cancel order</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}
