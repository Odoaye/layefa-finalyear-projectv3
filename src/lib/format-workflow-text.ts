/** Keep earlier system-generated records readable without changing saved order data. */
export function formatWorkflowText(text: string) {
  return text
    .replace(/^Demo payment confirmed$/, "Payment recorded")
    .replace(/^Demo (card|bank-transfer|ussd|cash) payment confirmed\. No money was transferred\.$/, (_, method: string) =>
      `${method.replace("-", " ")} payment recorded.`)
    .replace("Cancelled before dispatch. Demo refund recorded; no actual money moved.", "Cancelled before dispatch. Payment record updated.")
    .replace("Demo payment marked refunded.", "Payment record updated.")
    .replace(/^Illustrative demo checkpoint\.$/, "Checkpoint recorded.")
    .replace(/^Seeded demo record$/, "System");
}
