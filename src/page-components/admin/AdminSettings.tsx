"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Globe, Bell, Shield, CreditCard, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import AdminLayout from "@/layouts/AdminLayout";
import { useToast } from "@/hooks/use-toast";
import { useCatalog } from "@/context/CatalogContext";
import type { CatalogSettings } from "@/types/catalog";

type TextKey = "platformName" | "supportEmail" | "contactPhone" | "commissionRate" | "minWithdrawal" | "payoutSchedule";
type FlagKey = "allowVendorRegistration" | "comparisonEnabled" | "budgetEnabled" | "reviewsEnabled" | "vendorAnalyticsEnabled";
type Draft = Record<TextKey, string> & Record<FlagKey, boolean>;

const sections: { title: string; icon: typeof Globe; fields: { key: TextKey; label: string; type?: string }[] }[] = [
  { title: "Platform Settings", icon: Globe, fields: [
    { key: "platformName", label: "Platform Name" }, { key: "supportEmail", label: "Support Email", type: "email" }, { key: "contactPhone", label: "Contact Phone" },
  ] },
  { title: "Payment Settings", icon: CreditCard, fields: [
    { key: "commissionRate", label: "Commission Rate (%)", type: "number" }, { key: "minWithdrawal", label: "Min Withdrawal (₦)", type: "number" }, { key: "payoutSchedule", label: "Payout Schedule" },
  ] },
];
const flags: { key: FlagKey; label: string }[] = [
  { key: "allowVendorRegistration", label: "Allow vendor self-registration" },
  { key: "comparisonEnabled", label: "Price comparison feature enabled" },
  { key: "budgetEnabled", label: "Budget assistant feature enabled" },
  { key: "reviewsEnabled", label: "Customer reviews enabled" },
  { key: "vendorAnalyticsEnabled", label: "Vendor analytics enabled" },
];
const toDraft = (s: CatalogSettings): Draft => ({ ...s, commissionRate: String(s.commissionRate), minWithdrawal: String(s.minWithdrawal) });

export default function AdminSettings() {
  const { toast } = useToast();
  const { settings, saveSettings, isReady } = useCatalog();
  const [draft, setDraft] = useState<Draft>(() => toDraft(settings));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedOnce, setLoadedOnce] = useState(false);
  useEffect(() => { if (isReady && !loadedOnce) { setDraft(toDraft(settings)); setLoadedOnce(true); } }, [isReady, loadedOnce, settings]);

  const save = async () => {
    setSaving(true); setError(null);
    try {
      await saveSettings({ ...draft, commissionRate: Number(draft.commissionRate), minWithdrawal: Number(draft.minWithdrawal),
        platformName: draft.platformName.trim(), supportEmail: draft.supportEmail.trim(), contactPhone: draft.contactPhone.trim(), payoutSchedule: draft.payoutSchedule.trim() });
      toast({ title: "Settings saved", description: "Platform settings have been updated." });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Settings were not saved.");
    } finally { setSaving(false); }
  };

  return (
    <AdminLayout>
      <div className="space-y-6 max-w-2xl">
        <h1 className="text-2xl font-bold">System Settings</h1>

        {sections.map((section, si) => (
          <motion.div key={section.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: si * 0.1 }}
            className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center gap-2 mb-5">
              <section.icon className="w-5 h-5 text-primary" />
              <h3 className="font-bold">{section.title}</h3>
            </div>
            <div className="space-y-4">
              {section.fields.map(field => (
                <div key={field.key} className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4 items-center">
                  <Label htmlFor={field.key} className="text-sm font-medium">{field.label}</Label>
                  <Input id={field.key} type={field.type ?? "text"} data-testid={"input-" + field.key} disabled={!isReady}
                    value={draft[field.key]} onChange={e => setDraft(d => ({ ...d, [field.key]: e.target.value }))} />
                </div>
              ))}
            </div>
            {section.title === "Payment Settings" && <p className="text-xs text-muted-foreground mt-4">Recorded as platform policy only. Payments and payouts in this demo are simulated; no money moves.</p>}
          </motion.div>
        ))}

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center gap-2 mb-5">
            <Bell className="w-5 h-5 text-primary" />
            <h3 className="font-bold">Feature Flags</h3>
          </div>
          <div className="space-y-4">
            {flags.map(flag => (
              <div key={flag.key} className="flex items-center justify-between py-1">
                <Label htmlFor={flag.key} className="text-sm cursor-pointer">{flag.label}</Label>
                <Switch id={flag.key} disabled={!isReady} checked={draft[flag.key]} onCheckedChange={v => setDraft(d => ({ ...d, [flag.key]: v }))} data-testid={"toggle-" + flag.key} />
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="bg-card border border-dashed border-border rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <Shield className="w-5 h-5 text-muted-foreground" />
            <h3 className="font-bold">Security and Notifications</h3>
          </div>
          <p className="text-sm text-muted-foreground" data-testid="text-security-unavailable">
            Two-factor sign-in, email notifications, API rate limiting and fraud detection are not available. They need a real authentication, email and server service to be configured first. Sign-in in this demo uses mock accounts stored in this browser.
          </p>
        </motion.div>

        {error && <p role="alert" className="text-sm text-destructive" data-testid="text-settings-error">{error}</p>}
        <Button data-testid="btn-save-settings" size="lg" className="gap-2" onClick={save} disabled={!isReady || saving}>
          <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save All Settings"}
        </Button>
      </div>
    </AdminLayout>
  );
}
