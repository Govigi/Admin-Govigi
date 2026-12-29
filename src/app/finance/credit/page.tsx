"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CreditUrl } from "@/src/libs/utils/API/endpoints";
import {
  ArrowPathIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";

type CreditStatus = "none" | "pending" | "active" | "paused" | "blocked";
type CreditAccess = "inherit" | "allow" | "deny";

type CreditRow = {
  _id: string;
  customer?: {
    _id: string;
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
  };
  status: CreditStatus;
  limit: number;
  usedAmount: number;
  availableAmount: number;
  cycleDays: number;
  currentDueDate: string | null;
  isOverdue: boolean;
  applicationNote?: string;
  creditAccess?: CreditAccess;
  segmentCreditEnabled?: boolean;
  creditEnabled?: boolean;
};

type CreditTx = {
  _id: string;
  type: "use" | "repay" | "refund" | "adjustment";
  amount: number;
  note: string;
  createdBy: string;
  createdAt: string;
};

type Kpis = {
  pendingCount: number;
  activeCount: number;
  totalLimit: number;
  totalUsed: number;
  overdueCount: number;
};

const FILTERS = ["all", "pending", "active", "overdue", "paused", "blocked"] as const;

const fmtINR = (val: number) =>
  `₹${Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const badgeClass = (status: CreditStatus, isOverdue: boolean) => {
  if (isOverdue) return "bg-red-50 text-red-700 border-red-200";
  if (status === "active") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (status === "pending") return "bg-amber-50 text-amber-700 border-amber-200";
  if (status === "paused" || status === "blocked") return "bg-gray-100 text-gray-700 border-gray-300";
  return "bg-gray-50 text-gray-500 border-gray-200";
};

export default function CustomerCreditPage() {
  const [rows, setRows] = useState<CreditRow[]>([]);
  const [kpis, setKpis] = useState<Kpis>({
    pendingCount: 0,
    activeCount: 0,
    totalLimit: 0,
    totalUsed: 0,
    overdueCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const [editing, setEditing] = useState<CreditRow | null>(null);
  const [editStatus, setEditStatus] = useState<CreditStatus>("active");
  const [editLimit, setEditLimit] = useState("");
  const [editCycleDays, setEditCycleDays] = useState("30");
  const [editDueDate, setEditDueDate] = useState("");
  const [editCreditAccess, setEditCreditAccess] = useState<CreditAccess>("inherit");
  const [saving, setSaving] = useState(false);

  const [repaying, setRepaying] = useState<CreditRow | null>(null);
  const [repayAmount, setRepayAmount] = useState("");
  const [repayNote, setRepayNote] = useState("");

  const [ledgerRow, setLedgerRow] = useState<CreditRow | null>(null);
  const [ledger, setLedger] = useState<CreditTx[]>([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  const getHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${typeof window !== "undefined" ? localStorage.getItem("admin_token") : ""}`,
  });

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`${CreditUrl.getAccounts}?${params.toString()}`, {
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to load credit accounts");
      setRows(data.accounts || []);
      if (data.kpis) setKpis(data.kpis);
    } catch (err: any) {
      setError(err.message || "Failed to load credit accounts");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const openEdit = (row: CreditRow) => {
    setEditing(row);
    setEditStatus(row.status === "pending" ? "active" : row.status);
    setEditLimit(String(row.limit || ""));
    setEditCycleDays(String(row.cycleDays || 30));
    setEditDueDate(row.currentDueDate ? row.currentDueDate.slice(0, 10) : "");
    setEditCreditAccess(row.creditAccess || "inherit");
  };

  const handleSaveEdit = async () => {
    if (!editing?.customer?._id) return;
    setSaving(true);
    try {
      const res = await fetch(CreditUrl.updateAccount(editing.customer._id), {
        method: "PATCH",
        headers: getHeaders(),
        body: JSON.stringify({
          status: editStatus,
          limit: Number(editLimit) || 0,
          cycleDays: Number(editCycleDays) || 30,
          currentDueDate: editDueDate ? new Date(editDueDate).toISOString() : null,
          creditAccess: editCreditAccess,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Update failed");
      setEditing(null);
      await loadAccounts();
    } catch (err: any) {
      setError(err.message || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const openRepay = (row: CreditRow) => {
    setRepaying(row);
    setRepayAmount(String(row.usedAmount || ""));
    setRepayNote("Manual repayment (UPI/NEFT/Cash)");
  };

  const handleRecordRepay = async () => {
    if (!repaying?.customer?._id) return;
    const amt = Number(repayAmount);
    if (!amt || amt <= 0) {
      setError("Enter a valid repayment amount.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(CreditUrl.recordRepayment(repaying.customer._id), {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ amount: amt, note: repayNote.trim() || "Manual repayment" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Repayment failed");
      setRepaying(null);
      await loadAccounts();
    } catch (err: any) {
      setError(err.message || "Repayment failed");
    } finally {
      setSaving(false);
    }
  };

  const openLedger = async (row: CreditRow) => {
    if (!row.customer?._id) return;
    setLedgerRow(row);
    setLedgerLoading(true);
    try {
      const res = await fetch(CreditUrl.getTransactions(row.customer._id), {
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to load ledger");
      setLedger(data.transactions || []);
    } catch (err: any) {
      setError(err.message || "Failed to load ledger");
    } finally {
      setLedgerLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Customer Credit</h1>
            <p className="text-sm text-gray-500">Approve limits, record manual repayments, and review credit ledgers.</p>
          </div>
          <button
            onClick={loadAccounts}
            className="flex items-center gap-2 border border-gray-300 bg-white px-4 py-2 text-xs font-mono uppercase font-bold text-gray-700 hover:border-black"
          >
            <ArrowPathIcon className="h-4 w-4" />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border border-gray-200 bg-white p-4">
            <p className="text-xs font-mono uppercase text-gray-500">Pending Requests</p>
            <p className="mt-1 text-2xl font-bold text-amber-600">{kpis.pendingCount}</p>
          </div>
          <div className="border border-gray-200 bg-white p-4">
            <p className="text-xs font-mono uppercase text-gray-500">Total Active Limit</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{fmtINR(kpis.totalLimit)}</p>
          </div>
          <div className="border border-gray-200 bg-white p-4">
            <p className="text-xs font-mono uppercase text-gray-500">Total Outstanding</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">{fmtINR(kpis.totalUsed)}</p>
          </div>
          <div className="border border-gray-200 bg-white p-4">
            <p className="text-xs font-mono uppercase text-gray-500">Overdue Accounts</p>
            <p className="mt-1 text-2xl font-bold text-red-600">{kpis.overdueCount}</p>
          </div>
        </div>

        {error && (
          <div className="flex items-center justify-between border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
            <span>{error}</span>
            <button onClick={() => setError("")} className="font-bold">Dismiss</button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border border-gray-200 bg-white p-4">
          <div className="relative w-full sm:w-72">
            <MagnifyingGlassIcon className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or phone..."
              className="w-full border border-gray-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-black"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setStatusFilter(f)}
                className={`border px-3 py-1.5 text-xs font-mono uppercase font-bold ${
                  statusFilter === f
                    ? "border-black bg-black text-white"
                    : "border-gray-300 bg-white text-gray-600 hover:border-black"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto border border-gray-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-xs font-mono uppercase text-gray-600">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Visibility</th>
                <th className="px-4 py-3">Used / Limit</th>
                <th className="px-4 py-3">Available</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-gray-500">Loading credit accounts...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-gray-500">No credit accounts match your filter.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-gray-900">{row.customer?.customerName || "Unknown"}</div>
                      <div className="text-xs text-gray-500">{row.customer?.customerPhone || "-"}</div>
                      {row.applicationNote && (
                        <div className="mt-0.5 text-xs text-amber-700">Note: {row.applicationNote}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block border px-2 py-0.5 text-[11px] font-mono uppercase font-bold ${badgeClass(row.status, row.isOverdue)}`}>
                        {row.isOverdue ? "Overdue" : row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block border px-2 py-0.5 text-[11px] font-mono uppercase font-bold ${row.creditEnabled ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-gray-200 bg-gray-100 text-gray-600"}`}>
                        {row.creditEnabled ? "Visible" : "Hidden"}
                      </span>
                      <div className="mt-0.5 text-[10px] font-mono uppercase text-gray-400">
                        {row.creditAccess && row.creditAccess !== "inherit" ? `Override: ${row.creditAccess}` : "Segment"}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {fmtINR(row.usedAmount)} <span className="text-gray-400">/ {fmtINR(row.limit)}</span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">{fmtINR(row.availableAmount)}</td>
                    <td className="px-4 py-3 text-xs text-gray-600">
                      {row.currentDueDate ? new Date(row.currentDueDate).toLocaleDateString("en-IN") : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openEdit(row)}
                          className="border border-gray-300 px-2.5 py-1 text-xs font-semibold hover:border-black"
                        >
                          {row.status === "pending" ? "Approve / Edit" : "Manage"}
                        </button>
                        {row.usedAmount > 0 && (
                          <button
                            onClick={() => openRepay(row)}
                            className="border border-emerald-600 bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Record Repay
                          </button>
                        )}
                        <button
                          onClick={() => openLedger(row)}
                          className="border border-gray-300 px-2.5 py-1 text-xs font-semibold hover:border-black"
                        >
                          Ledger
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md border border-gray-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Manage Credit — {editing.customer?.customerName}</h2>
              <button onClick={() => setEditing(null)}><XMarkIcon className="h-5 w-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-mono uppercase text-gray-600">Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as CreditStatus)}
                  className="w-full border border-gray-300 p-2 text-sm"
                >
                  <option value="pending">Pending</option>
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                  <option value="blocked">Blocked</option>
                  <option value="none">None</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-mono uppercase text-gray-600">Credit Limit (₹)</label>
                <input
                  type="number"
                  value={editLimit}
                  onChange={(e) => setEditLimit(e.target.value)}
                  className="w-full border border-gray-300 p-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-mono uppercase text-gray-600">Cycle Days</label>
                <input
                  type="number"
                  value={editCycleDays}
                  onChange={(e) => setEditCycleDays(e.target.value)}
                  className="w-full border border-gray-300 p-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-mono uppercase text-gray-600">Due Date (optional override)</label>
                <input
                  type="date"
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                  className="w-full border border-gray-300 p-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-mono uppercase text-gray-600">App Visibility</label>
                <select
                  value={editCreditAccess}
                  onChange={(e) => setEditCreditAccess(e.target.value as CreditAccess)}
                  className="w-full border border-gray-300 p-2 text-sm"
                >
                  <option value="inherit">Inherit from Segment ({editing.segmentCreditEnabled ? "ON" : "OFF"})</option>
                  <option value="allow">Force Show</option>
                  <option value="deny">Force Hide</option>
                </select>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setEditing(null)} className="border border-gray-300 px-4 py-2 text-sm">Cancel</button>
              <button
                disabled={saving}
                onClick={handleSaveEdit}
                className="bg-black px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {repaying && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md border border-gray-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Record Repayment — {repaying.customer?.customerName}</h2>
              <button onClick={() => setRepaying(null)}><XMarkIcon className="h-5 w-5" /></button>
            </div>
            <p className="mb-4 text-sm text-gray-600">Current due: <strong>{fmtINR(repaying.usedAmount)}</strong></p>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-mono uppercase text-gray-600">Amount Received (₹)</label>
                <input
                  type="number"
                  value={repayAmount}
                  onChange={(e) => setRepayAmount(e.target.value)}
                  className="w-full border border-gray-300 p-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-mono uppercase text-gray-600">Note / Reference</label>
                <input
                  value={repayNote}
                  onChange={(e) => setRepayNote(e.target.value)}
                  className="w-full border border-gray-300 p-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setRepaying(null)} className="border border-gray-300 px-4 py-2 text-sm">Cancel</button>
              <button
                disabled={saving}
                onClick={handleRecordRepay}
                className="bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving ? "Recording..." : "Confirm Repayment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {ledgerRow && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div>
                <h2 className="font-bold text-gray-900">{ledgerRow.customer?.customerName} — Ledger</h2>
                <p className="text-xs text-gray-500">
                  Used {fmtINR(ledgerRow.usedAmount)} / Limit {fmtINR(ledgerRow.limit)}
                </p>
              </div>
              <button onClick={() => setLedgerRow(null)}><XMarkIcon className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {ledgerLoading ? (
                <p className="text-sm text-gray-500">Loading transactions...</p>
              ) : ledger.length === 0 ? (
                <p className="text-sm text-gray-500">No credit transactions yet.</p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {ledger.map((tx) => {
                    const isPositive = tx.type === "repay" || tx.type === "refund";
                    return (
                      <div key={tx._id} className="flex items-center justify-between py-3">
                        <div>
                          <div className="text-sm font-semibold text-gray-900">{tx.note || tx.type}</div>
                          <div className="text-xs text-gray-500">
                            {new Date(tx.createdAt).toLocaleString("en-IN")} · {tx.createdBy}
                          </div>
                        </div>
                        <div className={`text-sm font-bold ${isPositive ? "text-emerald-700" : "text-gray-900"}`}>
                          {isPositive ? `+ ${fmtINR(tx.amount)}` : `- ${fmtINR(tx.amount)}`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
