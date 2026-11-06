"use client";

import { Store } from "lucide-react";
import StaffBoard from "@/components/fulfillment/StaffBoard";

export default function PickupDashboard() {
  return (
    <StaffBoard
      title="Pickup shop counter"
      subtitle="Receive packages from the warehouse and hand them over against the customer's pickup code."
      icon={<Store className="w-5 h-5" />}
      actions={[{ from: "in_transit_pickup", to: "ready_for_pickup" }, { from: "ready_for_pickup", to: "collected" }]}
      processedStages={["collected"]}
      defaultLocation="MarketCompare Ikeja Pickup Shop"
    />
  );
}
