"use client";

import { useState, type ReactNode } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";

interface Props {
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  successTitle: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}

/** Confirmation dialog that awaits the mutation and only reports success once it resolves. */
export default function ConfirmAction({ trigger, title, description, confirmLabel, successTitle, destructive, onConfirm }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();
  const run = async (event: React.MouseEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await onConfirm();
      toast({ title: successTitle });
      setOpen(false);
    } catch (error) {
      toast({ variant: "destructive", title: "Not saved", description: error instanceof Error ? error.message : "Something went wrong." });
    } finally { setBusy(false); }
  };
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy} data-testid="btn-confirm-cancel">Cancel</AlertDialogCancel>
          <AlertDialogAction data-testid="btn-confirm-action" disabled={busy} onClick={run}
            className={destructive ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined}>
            {busy ? "Saving..." : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
