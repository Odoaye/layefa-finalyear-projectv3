"use client";

import { useState } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { useCatalog } from "@/context/CatalogContext";
import { useToast } from "@/hooks/use-toast";

export default function ReviewForm({ productId }: { productId: string }) {
  const { user } = useAuth();
  const { addReview, reviews, settings } = useCatalog();
  const { toast } = useToast();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!settings.reviewsEnabled) return <p className="text-sm text-muted-foreground" data-testid="text-reviews-disabled">New reviews are currently turned off by the admin.</p>;
  if (!user) return (
    <p className="text-sm text-muted-foreground" data-testid="text-review-signin">
      <Link href="/login" className="text-primary font-medium hover:underline">Sign in as a customer</Link> to review a product after collecting it.
    </p>
  );
  if (user.role !== "customer") return null;
  if (reviews.some(r => r.id === "review-" + user.id + "-" + productId)) return <p className="text-sm text-muted-foreground" data-testid="text-already-reviewed">Thanks, you have reviewed this product.</p>;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await addReview(productId, rating, comment);
      toast({ title: "Review posted", description: "Thank you for sharing your experience." });
      setRating(0); setComment("");
    } catch (err) { setError(err instanceof Error ? err.message : "Review not saved."); }
    finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="bg-card border border-border rounded-xl p-4 space-y-3" data-testid="form-review">
      <div>
        <p className="font-semibold text-sm">Write a review</p>
        <p className="text-xs text-muted-foreground">Available once you have collected this product from a pickup desk.</p>
      </div>
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map(n => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={n + " star" + (n > 1 ? "s" : "")}
            onClick={() => setRating(n)} data-testid={"btn-rating-" + n} className="p-0.5">
            <Star className={"w-6 h-6 transition-colors " + (n <= rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground")} />
          </button>
        ))}
      </div>
      <Textarea rows={3} value={comment} onChange={e => setComment(e.target.value)} placeholder="How was the product and the pickup?" data-testid="input-review-comment" />
      {error && <p role="alert" className="text-sm text-destructive" data-testid="text-review-error">{error}</p>}
      <Button type="submit" size="sm" disabled={busy} data-testid="btn-submit-review">{busy ? "Posting..." : "Post review"}</Button>
    </form>
  );
}
