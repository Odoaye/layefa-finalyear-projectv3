"use client";

import { useState } from "react";
import { Reply } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCatalog } from "@/context/CatalogContext";
import { useToast } from "@/hooks/use-toast";

export default function ReplyForm({ reviewId, existing }: { reviewId: string; existing?: string }) {
  const { replyReview } = useCatalog();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(existing ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!open) return (
    <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs mt-1" onClick={() => { setText(existing ?? ""); setOpen(true); }} data-testid={"btn-reply-" + reviewId}>
      <Reply className="w-3 h-3" /> {existing ? "Edit reply" : "Reply"}
    </Button>
  );
  const submit = async () => {
    setBusy(true); setError(null);
    try {
      await replyReview(reviewId, text);
      toast({ title: "Reply saved", description: "Customers see it under this review." });
      setOpen(false);
    } catch (e) { setError(e instanceof Error ? e.message : "Reply not saved."); }
    finally { setBusy(false); }
  };
  return (
    <div className="mt-2 space-y-2">
      <Textarea rows={2} value={text} onChange={e => setText(e.target.value)} placeholder="Write a public reply..." data-testid={"input-reply-" + reviewId} />
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button size="sm" disabled={busy} onClick={submit} data-testid={"btn-save-reply-" + reviewId}>{busy ? "Saving..." : "Post reply"}</Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </div>
  );
}
