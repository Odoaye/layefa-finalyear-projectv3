"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Search, Users, Shield, Ban, Eye, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import AdminLayout from "@/layouts/AdminLayout";
import ConfirmAction from "@/components/ConfirmAction";
import { useAuth, type User } from "@/context/AuthContext";
import { useCatalog } from "@/context/CatalogContext";

function UserDetails({ account, status }: { account: User; status: string }) {
  const rows: [string, string | undefined][] = [
    ["Email", account.email], ["Role", account.role], ["Status", status], ["Phone", account.phone],
    ["Shop name", account.shopName], ["Business type", account.businessType], ["Address", account.address],
    ["CAC number", account.cacNumber], ["Account ID", account.id],
  ];
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={"View " + account.name} data-testid={"btn-view-user-" + account.id}><Eye className="w-3.5 h-3.5" /></Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{account.name}</DialogTitle><DialogDescription>Profile details stored for this mock account.</DialogDescription></DialogHeader>
        <dl className="divide-y divide-border text-sm">
          {rows.filter(([, v]) => v).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-muted-foreground">{k}</dt><dd className="font-medium text-right break-all">{v}</dd></div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminUsers() {
  const [search, setSearch] = useState("");
  const { accounts } = useAuth();
  const { userStatus, setUserStatus } = useCatalog();
  const statusOf = (id: string) => userStatus[id] ?? "active";
  const q = search.toLowerCase();
  const filtered = accounts.filter(u => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  const suspended = accounts.filter(u => statusOf(u.id) === "suspended").length;

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">User Management</h1>
          <p className="text-muted-foreground text-sm">{accounts.length} customer and vendor accounts</p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Total Users", value: accounts.length, icon: Users, color: "bg-blue-100 text-blue-700" },
            { label: "Active", value: accounts.length - suspended, icon: Shield, color: "bg-green-100 text-green-700" },
            { label: "Suspended", value: suspended, icon: Ban, color: "bg-red-100 text-red-700" },
          ].map(stat => (
            <div key={stat.label} className={"rounded-xl p-4 border border-current/20 " + stat.color}>
              <stat.icon className="w-5 h-5 mb-2" />
              <p className="text-xl font-bold" data-testid={"stat-" + stat.label.toLowerCase().replace(/\s+/g, "-")}>{stat.value}</p>
              <p className="text-xs">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input data-testid="search-users" placeholder="Search by name or email..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground bg-card border border-border rounded-xl p-6 text-center" data-testid="text-no-users">
            {accounts.length === 0 ? "No customer or vendor accounts yet." : "No accounts match your search."}
          </p>
        ) : (
          <div className="bg-card border border-border rounded-xl overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left text-xs font-semibold text-muted-foreground uppercase px-4 py-3">User</th>
                  <th className="text-center text-xs font-semibold text-muted-foreground uppercase px-4 py-3 hidden sm:table-cell">Role</th>
                  <th className="text-center text-xs font-semibold text-muted-foreground uppercase px-4 py-3">Status</th>
                  <th className="text-right text-xs font-semibold text-muted-foreground uppercase px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((account, i) => {
                  const status = statusOf(account.id);
                  const active = status === "active";
                  return (
                    <motion.tr key={account.role + account.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }}
                      className="border-b border-border last:border-0 hover:bg-muted/20" data-testid={"user-row-" + account.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">{account.name.charAt(0)}</div>
                          <div>
                            <p className="font-medium text-sm">{account.name}</p>
                            <p className="text-xs text-muted-foreground">{account.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center hidden sm:table-cell">
                        <Badge variant="outline" className="text-[10px] capitalize">{account.role}</Badge>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant="secondary" data-testid={"status-user-" + account.id} className={"text-[10px] " + (active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700")}>{status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <UserDetails account={account} status={status} />
                          <ConfirmAction
                            trigger={<Button variant="ghost" size="icon" className={"h-8 w-8 " + (active ? "text-destructive" : "text-primary")} aria-label={active ? "Suspend" : "Reactivate"} data-testid={"btn-ban-user-" + account.id}>
                              {active ? <Ban className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}</Button>}
                            title={active ? "Suspend " + account.name + "?" : "Reactivate " + account.name + "?"}
                            description={active ? "They will be unable to sign in" + (account.role === "vendor" ? " and their listings are hidden from customers." : ".") : "They can sign in again."}
                            confirmLabel={active ? "Suspend" : "Reactivate"} destructive={active}
                            successTitle={active ? "Account suspended" : "Account reactivated"}
                            onConfirm={() => setUserStatus(account.id, active ? "suspended" : "active")} />
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
