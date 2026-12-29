export const ORDER_STATUS_OPTIONS = [
  { value: "Order Placed", label: "Order Placed" },
  { value: "Packed", label: "Packed" },
  { value: "Out for Delivery", label: "Out for Delivery" },
  { value: "Delivered", label: "Delivered" },
  { value: "Cancelled", label: "Cancelled" },
] as const;

export const PAYMENT_STATUS_OPTIONS = [
  { value: "Pending", label: "Pending" },
  { value: "Partial", label: "Partial" },
  { value: "Paid", label: "Paid" },
  { value: "Failed", label: "Failed" },
  { value: "Credit", label: "Credit" },
  { value: "Refund Pending", label: "Refund Pending" },
  { value: "Refunded", label: "Refunded" },
  { value: "Refund Failed", label: "Refund Failed" },
] as const;

export const ORDER_STEPPER_STEPS = [
  "Order Placed",
  "Packed",
  "Out for Delivery",
  "Delivered",
] as const;

export function getOrderStatusBadgeClass(status?: string): string {
  const s = String(status || "").toLowerCase().trim();
  if (s === "delivered" || s === "completed") {
    return "bg-green-50 text-green-700 border-green-200/80";
  }
  if (s === "cancelled" || s === "rejected") {
    return "bg-red-50 text-red-700 border-red-200/80";
  }
  if (s === "out for delivery" || s === "shipped" || s === "dispatched") {
    return "bg-indigo-50 text-indigo-700 border-indigo-200/80";
  }
  if (s === "packed" || s === "confirmed" || s === "processing") {
    return "bg-blue-50 text-blue-700 border-blue-200/80";
  }
  return "bg-yellow-50 text-yellow-700 border-yellow-200/80";
}

export function getPaymentStatusBadgeClass(status?: string): string {
  const s = String(status || "").toLowerCase().trim();
  if (s === "paid") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (s === "partial" || s === "credit") return "bg-blue-50 text-blue-700 border-blue-200";
  if (s === "refunded") return "bg-slate-100 text-slate-700 border-slate-300";
  if (s === "failed" || s === "refund failed") return "bg-red-50 text-red-700 border-red-200";
  return "bg-amber-50 text-amber-700 border-amber-200";
}

export function isNeedsReassignment(order?: { status?: string; sourcingStatus?: string }): boolean {
  if (!order) return false;
  return (
    String(order.sourcingStatus || "").toLowerCase() === "rejected" &&
    String(order.status || "").toLowerCase() !== "cancelled"
  );
}
