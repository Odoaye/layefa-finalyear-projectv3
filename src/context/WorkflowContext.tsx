"use client";

import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { formatWorkflowText } from "@/lib/format-workflow-text";
import type { FulfillmentState } from "@/lib/fulfillment-engine";
import type { CheckoutInput, CheckpointInput, FulfillmentStage, PaymentReceipt } from "@/types/fulfillment";

interface WorkflowContextType extends Omit<FulfillmentState, "version"> {
  isReady: boolean; storageError: string | null;
  placePaidOrders: (input: CheckoutInput) => Promise<PaymentReceipt>;
  advanceOrder: (id: string, target: FulfillmentStage, details: CheckpointInput) => Promise<void>;
  cancelOrder: (id: string) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
}
const Context = createContext<WorkflowContextType | undefined>(undefined);
export function WorkflowProvider({ children }: { children: ReactNode }) {
  const { data, command, user, isReady, connectionError } = useAuth();
  const { toast } = useToast();
  const seen = useRef<{ userId?: string; ids: Set<string> }>({ ids: new Set() });
  const state = data?.workflow ?? { orders: [], notifications: [] };
  useEffect(() => {
    if (!data) return;
    if (seen.current.userId === user?.id && user?.role === "customer") {
      const latest = data.workflow.notifications.find(n => !seen.current.ids.has(n.id) && !n.readAt);
      if (latest) toast({ title: formatWorkflowText(latest.title), description: formatWorkflowText(latest.message) });
    }
    seen.current = { userId: user?.id, ids: new Set(data.workflow.notifications.map(n => n.id)) };
  }, [data, user?.id, user?.role, toast]);
  return <Context.Provider value={{
    ...state, isReady: isReady && !!data, storageError: connectionError,
    placePaidOrders: input => command<PaymentReceipt>({ action: "placePaidOrders", input }),
    advanceOrder: (id, target, input) => command({ action: "advanceOrder", id, target, input }),
    cancelOrder: id => command({ action: "cancelOrder", id }),
    markNotificationRead: id => command({ action: "markNotificationRead", id }),
  }}>{children}</Context.Provider>;
}
export function useWorkflow() {
  const context = useContext(Context);
  if (!context) throw new Error("useWorkflow must be used within WorkflowProvider");
  return context;
}
