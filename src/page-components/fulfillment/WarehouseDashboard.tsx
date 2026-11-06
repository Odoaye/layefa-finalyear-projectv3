"use client";

import { Warehouse } from "lucide-react";
import StaffBoard from "@/components/fulfillment/StaffBoard";

export default function WarehouseDashboard() {
  return (
    <StaffBoard
      title="Warehouse desk"
      subtitle="Receive vendor packages, then dispatch them to the customer's pickup shop."
      icon={<Warehouse className="w-5 h-5" />}
      actions={[{ from: "in_transit_warehouse", to: "at_warehouse" }, { from: "at_warehouse", to: "in_transit_pickup" }]}
      processedStages={["in_transit_pickup", "ready_for_pickup", "collected"]}
      defaultLocation="MarketCompare Central Warehouse, Ikeja"
    />
  );
}
