"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Search, CheckCircle, Clock, XCircle, Star, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import AdminLayout from "@/layouts/AdminLayout";
import { useCatalog } from "@/context/CatalogContext";
import ConfirmAction from "@/components/ConfirmAction";

export default function AdminVendors() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const { vendors, vendorStatus, setVendorStatus } = useCatalog();
  const statusOf = (id: string) => vendorStatus[id] ?? "pending";

  const filtered = vendors.filter(v => {
    const matchSearch = v.name.toLowerCase().includes(search.toLowerCase()) || v.location.toLowerCase().includes(search.toLowerCase());
    const s = statusOf(v.id);
    const matchFilter = filter === "all" || (filter === "verified" ? s === "approved" : s === filter);
    return matchSearch && matchFilter;
  });

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Vendor Management</h1>
          <p className="text-muted-foreground text-sm">{vendors.length} registered vendors</p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Total Vendors", value: vendors.length, icon: Store, color: "bg-blue-100 text-blue-700" },
            { label: "Verified", value: vendors.filter(v => statusOf(v.id) === "approved").length, icon: CheckCircle, color: "bg-green-100 text-green-700" },
            { label: "Pending Review", value: vendors.filter(v => statusOf(v.id) === "pending").length, icon: Clock, color: "bg-yellow-100 text-yellow-700" },
          ].map(stat => (
            <div key={stat.label} className={`rounded-xl p-4 ${stat.color} border border-current/20`}>
              <stat.icon className="w-5 h-5 mb-2" />
              <p className="text-xl font-bold">{stat.value}</p>
              <p className="text-xs">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input data-testid="search-vendors" placeholder="Search vendors..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div className="flex gap-1.5">
            {["all", "verified", "pending", "rejected"].map(f => (
              <button key={f} onClick={() => setFilter(f)} data-testid={"filter-" + f}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors capitalize ${filter === f ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>
                {f}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 && <p className="text-sm text-muted-foreground bg-card border border-border rounded-xl p-6 text-center" data-testid="text-no-vendors">No vendors in this view.</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((vendor, i) => (
            <motion.div key={vendor.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className="bg-card border border-border rounded-xl p-5"
              data-testid={`vendor-card-${vendor.id}`}>
              <div className="flex items-start gap-3 mb-4">
                <img src={vendor.logo || "/product-placeholder.svg"} alt="" className="w-12 h-12 rounded-xl object-cover" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="font-semibold text-sm truncate">{vendor.name}</p>
                    {vendor.isVerified && <CheckCircle className="w-4 h-4 text-primary shrink-0" />}
                  </div>
                  <p className="text-xs text-muted-foreground">{vendor.location}</p>
                  <div className="flex items-center gap-1 mt-1">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    <span className="text-xs font-medium">{vendor.avgRating}</span>
                    <span className="text-xs text-muted-foreground">· {vendor.totalSales.toLocaleString()} sales</span>
                  </div>
                </div>
              </div>

              <Badge variant="secondary" data-testid={"status-vendor-" + vendor.id} className={"mb-4 text-[10px] " + ({ approved: "bg-green-100 text-green-700", pending: "bg-yellow-100 text-yellow-700", rejected: "bg-red-100 text-red-700" })[statusOf(vendor.id)]}>
                {({ approved: "Verified", pending: "Pending Review", rejected: "Rejected" })[statusOf(vendor.id)]}
              </Badge>

              <div className="flex gap-2">
                {statusOf(vendor.id) !== "approved" && (
                  <ConfirmAction
                    trigger={<Button size="sm" className="flex-1 gap-1.5 h-8 text-xs" data-testid={"btn-approve-" + vendor.id}><CheckCircle className="w-3.5 h-3.5" /> Approve</Button>}
                    title={"Approve " + vendor.name + "?"} description="The shop is marked verified and its listings are shown to customers."
                    confirmLabel="Approve" successTitle="Vendor approved" onConfirm={() => setVendorStatus(vendor.id, "approved")} />
                )}
                {statusOf(vendor.id) === "pending" && (
                  <ConfirmAction
                    trigger={<Button size="sm" variant="outline" className="gap-1.5 h-8 text-xs text-destructive border-destructive/30" data-testid={"btn-reject-" + vendor.id}><XCircle className="w-3.5 h-3.5" /> Reject</Button>}
                    title={"Reject " + vendor.name + "?"} description="Rejected shops are hidden from customers and cannot change listings."
                    confirmLabel="Reject" destructive successTitle="Vendor rejected" onConfirm={() => setVendorStatus(vendor.id, "rejected")} />
                )}
                {statusOf(vendor.id) === "approved" && (
                  <ConfirmAction
                    trigger={<Button size="sm" variant="outline" className="flex-1 h-8 text-xs" data-testid={"btn-revoke-" + vendor.id}>Revoke Verification</Button>}
                    title="Revoke verification?" description={vendor.name + " returns to pending review. Listings stay visible but unverified."}
                    confirmLabel="Revoke" destructive successTitle="Verification revoked" onConfirm={() => setVendorStatus(vendor.id, "pending")} />
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
}
