"use client";

import { Store } from "lucide-react";
import { useCatalog } from "@/context/CatalogContext";

/** Lists vendor replies stored under "reviewId:vendorId". */
export default function ReviewReplies({ reviewId, onlyVendorId }: { reviewId: string; onlyVendorId?: string }) {
  const { reviewReplies, getVendorById } = useCatalog();
  const replies = Object.entries(reviewReplies)
    .filter(([key]) => key.startsWith(reviewId + ":"))
    .map(([key, text]) => ({ vendorId: key.slice(reviewId.length + 1), text }))
    .filter(r => !onlyVendorId || r.vendorId === onlyVendorId);
  if (replies.length === 0) return null;
  return (
    <div className="mt-2 space-y-2 pl-4 border-l-2 border-primary/30">
      {replies.map(r => (
        <div key={r.vendorId} className="text-sm" data-testid={"text-reply-" + reviewId + "-" + r.vendorId}>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Store className="w-3 h-3" /> {getVendorById(r.vendorId)?.name ?? "Vendor"} replied
          </p>
          <p className="text-muted-foreground leading-relaxed">{r.text}</p>
        </div>
      ))}
    </div>
  );
}
