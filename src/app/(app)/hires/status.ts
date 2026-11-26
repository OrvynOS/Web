/** A job's status, for people, and the badge tone it gets. */
export const HIRE_STATUS: Record<string, { label: string; tone: "" | "live" | "warn" | "failed" }> = {
  awaiting_payment: { label: "Awaiting payment", tone: "warn" },
  funded: { label: "In progress", tone: "warn" },
  delivered: { label: "Delivered: in review", tone: "live" },
  released: { label: "Completed", tone: "live" },
  refunded: { label: "Refunded", tone: "" },
  disputed: { label: "Disputed", tone: "failed" },
  resolved: { label: "Resolved", tone: "" },
  expired: { label: "Expired (not paid)", tone: "" },
  invalid: { label: "Payment refunded", tone: "failed" },
};

export const hireStatus = (s: string) => HIRE_STATUS[s] ?? { label: s, tone: "" as const };
