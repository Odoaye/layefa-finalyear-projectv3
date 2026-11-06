"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Inbox, CheckCircle2, Mail, Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import AdminLayout from "@/layouts/AdminLayout";
import ConfirmAction from "@/components/ConfirmAction";
import { useCatalog } from "@/context/CatalogContext";

const fmt = (iso: string) => new Date(iso).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });

export default function AdminMessages() {
  const { messages, resolveMessage, isReady } = useCatalog();
  const [filter, setFilter] = useState<"open" | "resolved" | "all">("open");
  const open = messages.filter(m => !m.resolvedAt).length;
  const shown = messages.filter(m => filter === "all" || (filter === "open" ? !m.resolvedAt : !!m.resolvedAt));

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Support Inbox</h1>
            <p className="text-muted-foreground text-sm">{open} open of {messages.length} messages from the contact form</p>
          </div>
          <div className="flex gap-1.5">
            {(["open", "resolved", "all"] as const).map(f => (
              <button key={f} onClick={() => setFilter(f)} data-testid={"filter-messages-" + f}
                className={"px-3 py-2 rounded-lg text-xs font-medium capitalize transition-colors " + (filter === f ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80")}>
                {f}
              </button>
            ))}
          </div>
        </div>

        {!isReady ? (
          <div className="space-y-3">{[0, 1].map(i => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}</div>
        ) : shown.length === 0 ? (
          <div className="text-center py-14 bg-card border border-border rounded-xl" data-testid="text-inbox-empty">
            <Inbox className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="font-medium">{messages.length === 0 ? "No messages yet" : "Nothing in this view"}</p>
            <p className="text-sm text-muted-foreground">Submissions from the Contact page appear here.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {shown.map((m, i) => (
              <motion.article key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                className={"bg-card border rounded-xl p-5 " + (m.resolvedAt ? "border-border opacity-80" : "border-primary/30")} data-testid={"card-message-" + m.id}>
                <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold">{m.subject}</h3>
                      <span className="font-mono text-xs text-muted-foreground">{m.id}</span>
                      {m.customerId && <Badge variant="outline" className="text-[10px]">Signed-in customer</Badge>}
                    </div>
                    <p className="text-sm">{m.name}</p>
                  </div>
                  <Badge variant="secondary" className={"text-[10px] " + (m.resolvedAt ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700")} data-testid={"status-message-" + m.id}>
                    {m.resolvedAt ? "Resolved " + fmt(m.resolvedAt) : "Open"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground whitespace-pre-line mb-3">{m.message}</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <a href={"mailto:" + m.email} className="flex items-center gap-1 hover:text-primary" data-testid={"link-email-" + m.id}><Mail className="w-3 h-3" /> {m.email}</a>
                  {m.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {m.phone}</span>}
                  <span>Received {fmt(m.createdAt)}</span>
                  {!m.resolvedAt && (
                    <span className="ml-auto">
                      <ConfirmAction
                        trigger={<Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" data-testid={"btn-resolve-" + m.id}><CheckCircle2 className="w-3.5 h-3.5" /> Mark resolved</Button>}
                        title="Mark as resolved?" description={"Message " + m.id + " moves to the resolved list. The sender is not notified automatically."}
                        confirmLabel="Mark resolved" successTitle="Message resolved" onConfirm={() => resolveMessage(m.id)} />
                    </span>
                  )}
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
