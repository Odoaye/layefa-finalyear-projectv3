"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import VendorLayout from "@/layouts/VendorLayout";
import { useAuth } from "@/context/AuthContext";
import { useWorkflow } from "@/context/WorkflowContext";
import { formatPrice } from "@/data/mockData";
import { STAGES, STAGE_LABELS, type FulfillmentStage, type WorkflowOrder, type CheckpointInput } from "@/types/fulfillment";
import { CheckpointDialog, EmptyState, ErrorBanner, ListSkeleton, OrderRow, StatPill } from "@/components/fulfillment/shared";

export default function VendorOrders() {
  const { user } = useAuth();
  const { orders, isReady, storageError, advanceOrder } = useWorkflow();
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<"all" | FulfillmentStage>("all");
  const [active, setActive] = useState<WorkflowOrder | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const mine = useMemo(() => orders.filter(o => o.vendorId === user?.id).sort((a, b) => b.date.localeCompare(a.date)), [orders, user?.id]);
  const filtered = mine
    .filter(o => stageFilter === "all" || o.stage === stageFilter)
    .filter(o => !search || [o.id, o.customerName, ...o.items.map(i => i.name)].join(" ").toLowerCase().includes(search.toLowerCase()));

  const submit = async (order: WorkflowOrder, target: FulfillmentStage, input: CheckpointInput) => {
    await advanceOrder(order.id, target, input);
    setFlash(`${order.id} dispatched to the company warehouse.`);
  };

  return (
    <VendorLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Order Management</h1>
          <p className="text-muted-foreground text-sm">{mine.length} paid package{mine.length === 1 ? "" : "s"} for {user?.shopName ?? user?.name}. Dispatch each to the company warehouse.</p>
        </div>
        {storageError && <ErrorBanner message={storageError} />}
        {flash && <div role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 dark:bg-emerald-900/20 p-3 text-sm flex justify-between gap-2"><span>{flash}</span><button className="text-xs underline" onClick={() => setFlash(null)}>Dismiss</button></div>}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatPill label="Awaiting dispatch" value={mine.filter(o => o.stage === "paid").length} />
          <StatPill label="To warehouse" value={mine.filter(o => o.stage === "in_transit_warehouse").length} />
          <StatPill label="Warehouse to pickup" value={mine.filter(o => ["at_warehouse", "in_transit_pickup", "ready_for_pickup"].includes(o.stage)).length} />
          <StatPill label="Collected" value={mine.filter(o => o.stage === "collected").length} />
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input data-testid="search-orders" placeholder="Search orders..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select value={stageFilter} onValueChange={v => setStageFilter(v as "all" | FulfillmentStage)}>
            <SelectTrigger className="sm:w-64" data-testid="filter-status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stages</SelectItem>
              {[...STAGES, "cancelled" as FulfillmentStage].map(s => <SelectItem key={s} value={s}>{STAGE_LABELS[s]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {!isReady ? <ListSkeleton /> : filtered.length === 0 ? (
          <EmptyState title={mine.length === 0 ? "No paid orders for your shop yet" : "No orders match"} body={mine.length === 0 ? "When a customer pays (demo) for your listing, the package appears here for dispatch." : "Adjust the search or stage filter."} />
        ) : (
          <div className="space-y-3">
            {filtered.map(o => (
              <OrderRow key={o.id} order={o} actions={<>
                <span className="text-sm font-bold self-center mr-1">{formatPrice(o.total)}</span>
                {o.stage === "paid" && <Button size="sm" onClick={() => setActive(o)} data-testid={`btn-dispatch-${o.id}`}>Dispatch to warehouse</Button>}
              </>} />
            ))}
          </div>
        )}
      </div>
      <CheckpointDialog key={active?.id ?? "none"} order={active} target={active ? "in_transit_warehouse" : null}
        defaultLocation={user?.address ?? ""} onClose={() => setActive(null)} onSubmit={submit} />
    </VendorLayout>
  );
}
