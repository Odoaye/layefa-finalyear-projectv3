"use client";
import { formatWorkflowText } from "@/lib/format-workflow-text";

import { CheckCircle, Clock, Package, Truck, Home, Warehouse, Store, CreditCard, Factory } from "lucide-react";
import { STAGES, STAGE_LABELS, type FulfillmentStage, type ShipmentEvent } from "@/types/fulfillment";

type OrderStatus = 'placed' | 'processing' | 'shipped' | 'out-for-delivery' | 'delivered' | 'cancelled';

const steps = [
  { key: 'placed', label: 'Order Placed', icon: CheckCircle, desc: 'Your order has been received' },
  { key: 'processing', label: 'Processing', icon: Clock, desc: 'Vendor is preparing your order' },
  { key: 'shipped', label: 'Shipped', icon: Package, desc: 'Order is on its way' },
  { key: 'out-for-delivery', label: 'Out for Delivery', icon: Truck, desc: 'Delivery agent is on route' },
  { key: 'delivered', label: 'Delivered', icon: Home, desc: 'Order successfully delivered' },
];

const statusIndex: Record<string, number> = {
  placed: 0, processing: 1, shipped: 2, 'out-for-delivery': 3, delivered: 4, cancelled: -1
};

const stageIcons: Record<string, typeof CheckCircle> = {
  paid: CreditCard, in_transit_warehouse: Factory, at_warehouse: Warehouse,
  in_transit_pickup: Truck, ready_for_pickup: Store, collected: CheckCircle,
};

interface OrderTimelineProps {
  status?: OrderStatus;
  /** Workflow mode: when provided, renders the six fulfillment checkpoints with audit details. */
  stage?: FulfillmentStage;
  history?: ShipmentEvent[];
}

function CancelledCard({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-3 p-4 bg-destructive/10 border border-destructive/20 rounded-xl">
      <div className="w-10 h-10 rounded-full bg-destructive/20 flex items-center justify-center">
        <span className="text-destructive text-lg font-bold">!</span>
      </div>
      <div>
        <p className="font-semibold text-destructive">Order Cancelled</p>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}

function WorkflowTimeline({ stage, history = [] }: { stage: FulfillmentStage; history?: ShipmentEvent[] }) {
  const cancelEvent = history.find(e => e.stage === "cancelled");
  const currentIndex = stage === "cancelled" ? -1 : STAGES.indexOf(stage);
  return (
    <div className="space-y-4" data-testid="order-timeline">
      {stage === "cancelled" && <CancelledCard text={cancelEvent ? `Cancelled ${new Date(cancelEvent.at).toLocaleString("en-NG")} by ${cancelEvent.actorName}.` : "This order was cancelled before dispatch."} />}
      <ol className="relative">
        {STAGES.map((key, i) => {
          const Icon = stageIcons[key] ?? Package;
          const event = [...history].reverse().find(e => e.stage === key);
          const isDone = !!event || (currentIndex >= 0 && i <= currentIndex);
          const isCurrent = i === currentIndex;
          const isLast = i === STAGES.length - 1;
          return (
            <li key={key} className="relative flex gap-4 pb-6 last:pb-0" data-testid={`timeline-step-${key}`}>
              {!isLast && <span aria-hidden className={`absolute left-5 top-10 bottom-0 w-0.5 -translate-x-1/2 ${isDone && i < currentIndex ? "bg-primary" : "bg-border"}`} />}
              <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 z-10 ${isDone ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground border-2 border-border"} ${isCurrent ? "ring-4 ring-primary/20" : ""}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0 pt-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className={`font-medium text-sm ${isDone ? "text-foreground" : "text-muted-foreground"}`}>{i + 1}. {STAGE_LABELS[key]}</p>
                  {isCurrent && <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Current</span>}
                </div>
                {event ? (
                  <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs rounded-lg bg-muted/50 p-2.5">
                    <dt className="text-muted-foreground">Time</dt><dd>{new Date(event.at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</dd>
                    <dt className="text-muted-foreground">Location</dt><dd>{event.location}</dd>
                    <dt className="text-muted-foreground">Operator</dt><dd>{event.actorName} <span className="text-muted-foreground">({event.actorRole})</span></dd>
                    <dt className="text-muted-foreground">Reference</dt><dd className="font-mono break-all">{event.reference}</dd>
                    {event.condition && <><dt className="text-muted-foreground">Condition</dt><dd>{event.condition}</dd></>}
                    {event.recipientName && <><dt className="text-muted-foreground">Collected by</dt><dd>{event.recipientName}</dd></>}
                    {event.notes && <><dt className="text-muted-foreground">Notes</dt><dd className="whitespace-pre-wrap">{formatWorkflowText(event.notes)}</dd></>}
                  </dl>
                ) : (
                  <p className="text-xs text-muted-foreground mt-0.5">{stage === "cancelled" ? "Not reached" : "Waiting for this checkpoint to be recorded"}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function OrderTimeline({ status = 'placed', stage, history }: OrderTimelineProps) {
  if (stage) return <WorkflowTimeline stage={stage} history={history} />;
  const currentIndex = statusIndex[status] ?? 0;

  if (status === 'cancelled') return <CancelledCard text="This order has been cancelled and refund is being processed." />;

  return (
    <div className="relative" data-testid="order-timeline">
      <div className="absolute left-5 top-5 bottom-5 w-0.5 bg-border" />
      <div
        className="absolute left-5 top-5 w-0.5 bg-primary transition-all duration-700"
        style={{ height: `${(currentIndex / (steps.length - 1)) * 100}%` }}
      />
      <div className="space-y-6 relative">
        {steps.map((step, i) => {
          const Icon = step.icon;
          const isDone = i <= currentIndex;
          const isCurrent = i === currentIndex;
          return (
            <div key={step.key} className="flex items-center gap-4" data-testid={`timeline-step-${step.key}`}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 z-10 transition-all duration-300
                ${isDone ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground border-2 border-border"}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className={`font-medium text-sm ${isDone ? "text-foreground" : "text-muted-foreground"}`}>{step.label}</p>
                  {isCurrent && <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Current</span>}
                </div>
                <p className="text-xs text-muted-foreground">{step.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
