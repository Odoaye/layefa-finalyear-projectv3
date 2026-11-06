"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Navbar from "@/components/Navbar";
import { useWorkflow } from "@/context/WorkflowContext";
import type { FulfillmentStage, WorkflowOrder, CheckpointInput } from "@/types/fulfillment";
import { PICKUP_POINTS } from "@/types/fulfillment";
import { ACTION_LABEL, CheckpointDialog, EmptyState, ErrorBanner, ListSkeleton, OrderRow, StatPill } from "./shared";

export interface BoardAction { from: FulfillmentStage; to: FulfillmentStage }

interface StaffBoardProps {
  title: string;
  subtitle: string;
  icon: ReactNode;
  actions: BoardAction[];
  /** Stages this desk has already handled (shown as processed records). */
  processedStages: FulfillmentStage[];
  defaultLocation: string;
}

/** Dedicated desk for warehouse / pickup staff. No admin sidebar. */
export default function StaffBoard({ title, subtitle, icon, actions, processedStages, defaultLocation }: StaffBoardProps) {
  const { orders, isReady, storageError, advanceOrder } = useWorkflow();
  const [tab, setTab] = useState<"queue" | "processed">("queue");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<{ order: WorkflowOrder; target: FulfillmentStage } | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const fromStages = actions.map(a => a.from);
  const match = (o: WorkflowOrder) => !query || [o.id, o.customerName, ...o.items.map(i => i.name)].join(" ").toLowerCase().includes(query.toLowerCase());
  const queue = useMemo(() => orders.filter(o => fromStages.includes(o.stage)), [orders, fromStages.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const processed = useMemo(() => orders.filter(o => processedStages.includes(o.stage)), [orders, processedStages.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = (tab === "queue" ? queue : processed).filter(match).sort((a, b) => b.date.localeCompare(a.date));

  const submit = async (order: WorkflowOrder, target: FulfillmentStage, input: CheckpointInput) => {
    await advanceOrder(order.id, target, input);
    setFlash(`${order.id}: ${ACTION_LABEL[target] ?? target} recorded.`);
  };

  return (
    <div className="min-h-[100dvh] bg-background">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 py-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0">{icon}</div>
          <div><h1 className="text-2xl font-bold">{title}</h1><p className="text-sm text-muted-foreground">{subtitle}</p></div>
        </div>
        {storageError && <ErrorBanner message={storageError} />}
        {flash && <div role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 dark:bg-emerald-900/20 p-3 text-sm flex justify-between gap-2"><span>{flash}</span><button className="text-xs underline" onClick={() => setFlash(null)}>Dismiss</button></div>}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {actions.map(a => <StatPill key={a.from} label={`To ${ACTION_LABEL[a.to]?.toLowerCase()}`} value={orders.filter(o => o.stage === a.from).length} />)}
          <StatPill label="Processed records" value={processed.length} />
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex gap-1 p-1 rounded-lg bg-muted" role="tablist">
            {(["queue", "processed"] as const).map(t => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium ${tab === t ? "bg-background shadow-sm" : "text-muted-foreground"}`}>
                {t === "queue" ? `Current (${queue.length})` : `Processed (${processed.length})`}
              </button>
            ))}
          </div>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search order id, customer, item" className="pl-9" value={query} onChange={e => setQuery(e.target.value)} />
          </div>
        </div>

        {!isReady ? <ListSkeleton /> : list.length === 0 ? (
          <EmptyState title={tab === "queue" ? "Nothing waiting at this desk" : "No processed records yet"} body={tab === "queue" ? "New packages appear here as soon as the previous checkpoint is recorded." : "Records you handle stay listed here for audit."} />
        ) : (
          <div className="space-y-3">
            {list.map(o => {
              const act = actions.find(a => a.from === o.stage);
              return (
                <OrderRow key={o.id} order={o} actions={act ? (
                  <Button size="sm" onClick={() => setActive({ order: o, target: act.to })} data-testid={`btn-advance-${o.id}`}>{ACTION_LABEL[act.to]}</Button>
                ) : undefined} />
              );
            })}
          </div>
        )}
      </main>
      <CheckpointDialog key={active ? `${active.order.id}-${active.target}` : "none"} order={active?.order ?? null} target={active?.target ?? null}
        defaultLocation={active && ["ready_for_pickup", "collected"].includes(active.target)
          ? PICKUP_POINTS.find(p => p.id === active.order.pickupPointId)?.name ?? defaultLocation
          : defaultLocation} onClose={() => setActive(null)} onSubmit={submit} />
    </div>
  );
}
