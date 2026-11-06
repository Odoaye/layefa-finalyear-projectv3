"use client";

import { useState, type ReactNode } from "react";
import { AlertCircle, PackageOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { STAGE_LABELS, PICKUP_POINTS, type FulfillmentStage, type CheckpointInput, type WorkflowOrder } from "@/types/fulfillment";
import { getVendorById } from "@/data/mockData";
import { useCatalog } from "@/context/CatalogContext";

export const STAGE_TONE: Record<FulfillmentStage, string> = {
  paid: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-200",
  in_transit_warehouse: "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-900/30 dark:text-sky-200",
  at_warehouse: "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-200",
  in_transit_pickup: "bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-200",
  ready_for_pickup: "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-200",
  collected: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-200",
  cancelled: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-200",
};

export const NEXT_STAGE: Partial<Record<FulfillmentStage, FulfillmentStage>> = {
  paid: "in_transit_warehouse",
  in_transit_warehouse: "at_warehouse",
  at_warehouse: "in_transit_pickup",
  in_transit_pickup: "ready_for_pickup",
  ready_for_pickup: "collected",
};

export const ACTION_LABEL: Partial<Record<FulfillmentStage, string>> = {
  in_transit_warehouse: "Dispatch to warehouse",
  at_warehouse: "Receive at warehouse",
  in_transit_pickup: "Dispatch to pickup shop",
  ready_for_pickup: "Receive at pickup shop",
  collected: "Confirm collection",
};

export function StageBadge({ stage }: { stage: FulfillmentStage }) {
  return <span className={`inline-flex max-w-full items-center rounded-full border px-2 py-0.5 text-left text-[11px] font-semibold whitespace-normal ${STAGE_TONE[stage]}`}>{STAGE_LABELS[stage]}</span>;
}

export const pickupPoint = (id: string) => PICKUP_POINTS.find(p => p.id === id);
export const vendorName = (id: string) => getVendorById(id)?.name ?? `Vendor ${id}`;
export const fmtDateTime = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

export function ErrorBanner({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  return (
    <div role="alert" className="flex gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <span className="flex-1">{message}</span>
      {onDismiss && <button type="button" onClick={onDismiss} className="text-xs font-semibold underline">Dismiss</button>}
    </div>
  );
}

export function ListSkeleton() {
  return <div className="space-y-3" aria-busy="true" aria-label="Loading">{[0, 1, 2].map(i => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}</div>;
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="text-center py-12 px-6 bg-card border border-dashed border-border rounded-xl">
      <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-3"><PackageOpen className="w-6 h-6 text-primary" /></div>
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StatPill({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
    </div>
  );
}

/** Compact order summary row used by staff dashboards. */
export function OrderRow({ order, actions, children }: { order: WorkflowOrder; actions?: ReactNode; children?: ReactNode }) {
  const { getVendorById: findVendor } = useCatalog();
  const pp = pickupPoint(order.pickupPointId);
  const last = order.history[order.history.length - 1];
  return (
    <div className="bg-card border border-border rounded-xl p-4" data-testid={`fulfillment-order-${order.id}`}>
      <div className="flex flex-col sm:flex-row sm:items-start gap-3">
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold">{order.id}</span>
            <StageBadge stage={order.stage} />
          </div>
          <p className="text-sm font-medium line-clamp-1">{order.items.map(i => `${i.name} x${i.quantity}`).join(", ")}</p>
          <p className="text-xs text-muted-foreground">
            {order.customerName} · {findVendor(order.vendorId)?.name ?? "Vendor"} · {pp?.name ?? order.pickupPointId}
          </p>
          {last && <p className="text-xs text-muted-foreground">Last: {fmtDateTime(last.at)} · {last.location} · {last.actorName}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2 sm:justify-end shrink-0">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

interface CheckpointDialogProps {
  order: WorkflowOrder | null;
  target: FulfillmentStage | null;
  defaultLocation?: string;
  onClose: () => void;
  onSubmit: (order: WorkflowOrder, target: FulfillmentStage, input: CheckpointInput) => Promise<void>;
}

/** Records a real demo checkpoint. Validates required fields, surfaces thrown errors. */
export function CheckpointDialog({ order, target, defaultLocation = "", onClose, onSubmit }: CheckpointDialogProps) {
  const open = !!order && !!target;
  const [location, setLocation] = useState(defaultLocation);
  const [reference, setReference] = useState("");
  const [condition, setCondition] = useState("Good, sealed");
  const [notes, setNotes] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [pickupCode, setPickupCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isCollect = target === "collected";

  const reset = () => { setLocation(defaultLocation); setReference(""); setCondition("Good, sealed"); setNotes(""); setRecipientName(""); setPickupCode(""); setError(null); setBusy(false); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !target || busy) return;
    if (!location.trim() || !reference.trim() || !condition.trim() || !notes.trim()) { setError("Location, reference, condition and notes are all required."); return; }
    if (isCollect && (!recipientName.trim() || !pickupCode.trim())) { setError("Enter the recipient name and the customer's pickup code."); return; }
    setBusy(true);
    try {
      await onSubmit(order, target, {
        location: location.trim(), reference: reference.trim(), notes: notes.trim(), condition: condition.trim(),
        ...(isCollect ? { recipientName: recipientName.trim(), pickupCode: pickupCode.trim() } : {}),
      });
      reset();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record this checkpoint.");
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) { reset(); onClose(); } }}>
      <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{target ? ACTION_LABEL[target] ?? STAGE_LABELS[target] : "Record checkpoint"}</DialogTitle>
          <DialogDescription>
            {order ? <>Order <span className="font-mono font-semibold">{order.id}</span> moves to “{target ? STAGE_LABELS[target] : ""}”. This checkpoint will be saved to the database.</> : null}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3" noValidate>
          {error && <ErrorBanner message={error} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="cp-location">Location</Label><Input id="cp-location" value={location} onChange={e => setLocation(e.target.value)} placeholder="Ikeja dock 2" /></div>
            <div className="space-y-1.5"><Label htmlFor="cp-ref">Reference</Label><Input id="cp-ref" value={reference} onChange={e => setReference(e.target.value)} placeholder="Waybill / seal no." /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="cp-cond">Package condition</Label><Input id="cp-cond" value={condition} onChange={e => setCondition(e.target.value)} /></div>
          {isCollect && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label htmlFor="cp-recipient">Recipient name</Label><Input id="cp-recipient" value={recipientName} onChange={e => setRecipientName(e.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="cp-code">Pickup code</Label><Input id="cp-code" value={pickupCode} onChange={e => setPickupCode(e.target.value)} className="font-mono uppercase" autoComplete="off" /></div>
            </div>
          )}
          <div className="space-y-1.5"><Label htmlFor="cp-notes">Notes</Label><Textarea id="cp-notes" rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Handled by, seal checked, ID verified..." /></div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => { reset(); onClose(); }}>Cancel</Button>
            <Button type="submit" disabled={busy} data-testid="btn-confirm-checkpoint">Record checkpoint</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
