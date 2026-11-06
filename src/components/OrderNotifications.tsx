"use client";
import { formatWorkflowText } from "@/lib/format-workflow-text";

import { Bell } from "lucide-react";
import { useRouter } from "next/navigation";
import { useWorkflow } from "@/context/WorkflowContext";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export default function OrderNotifications() {
  const { user } = useAuth();
  const { notifications, markNotificationRead } = useWorkflow();
  const router = useRouter();
  const { toast } = useToast();
  if (user?.role !== "customer") return null;
  const own = notifications.filter(n => n.customerId === user.id);
  const unread = own.filter(n => !n.readAt).length;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Order notifications, ${unread} unread`} data-testid="order-notifications">
          <Bell className="h-4 w-4" />
          {unread > 0 && <Badge className="absolute -right-1 -top-1 h-4 min-w-4 px-1 text-[10px]">{unread}</Badge>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(21rem,calc(100vw-2rem))] max-h-96 overflow-y-auto">
        <DropdownMenuLabel>Order updates {unread > 0 ? `(${unread} new)` : ""}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {!own.length && <p className="px-3 py-4 text-sm text-muted-foreground">Your payment and package updates will appear here.</p>}
        {own.slice(0, 30).map(item => (
          <DropdownMenuItem key={item.id} className="block cursor-pointer py-3" onClick={async () => {
            try {
              await markNotificationRead(item.id);
              router.push(`/dashboard/orders/${item.orderId}`);
            } catch (error) { toast({ title: "Could not open update", description: error instanceof Error ? error.message : "Try again." }); }
          }}>
            <p className={`text-sm ${!item.readAt ? "font-bold" : "font-medium"}`}>{formatWorkflowText(item.title)}</p>
            <p className="mt-1 whitespace-normal text-xs text-muted-foreground">{formatWorkflowText(item.message)}</p>
            <p className="mt-1 text-[10px] text-muted-foreground">{new Date(item.createdAt).toLocaleString("en-NG")}</p>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
