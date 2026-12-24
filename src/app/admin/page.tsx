"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import DashboardShell, {
  type FeedbackBanner,
  formatDateTime,
} from "@/components/dashboard/DashboardShell";

interface BusinessRecord {
  id: string;
  businessName: string;
  businessType: string;
  address: string;
  city: string;
  area: string;
  gstOrRegNumber: string | null;
  verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
  verifiedAt: string | null;
  user: {
    id: string;
    name: string;
    email: string | null;
    phone: string;
  };
}

interface AdminShift {
  id: string;
  title: string;
  area: string;
  startAt: string;
  endAt: string;
  capacity: number;
  bookedCount: number;
  status: string;
  business: {
    businessName: string;
    area: string;
  };
}

interface AuditLogEntry {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  createdAt: string;
  actor: {
    id: string;
    name: string;
    email: string | null;
    role: string;
  } | null;
}

interface AdminOverview {
  pendingBusinesses: BusinessRecord[];
  allBusinesses: BusinessRecord[];
  activeShifts: AdminShift[];
  rescueActiveShifts: AdminShift[];
  totalBookings: number;
  recentAuditLogs: AuditLogEntry[];
}

function verificationBadgeClass(status: BusinessRecord["verificationStatus"]): string {
  if (status === "VERIFIED") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (status === "REJECTED") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-amber-200 bg-amber-50 text-amber-700";
}

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState("verifications");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);
  const [busyBusinessId, setBusyBusinessId] = useState<string | null>(null);
  const [auditSearch, setAuditSearch] = useState("");

  const loadOverview = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await fetch("/api/admin/overview", { credentials: "include" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setFeedback({
          type: "error",
          message: err.error ?? "Failed to load admin overview.",
        });
        return;
      }
      setOverview(await res.json());
    } catch {
      setFeedback({
        type: "error",
        message: "Network error loading admin overview.",
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadOverview();
    }, 0);
    return () => clearTimeout(id);
  }, [loadOverview]);

  async function handleVerifyBusiness(
    businessId: string,
    verificationStatus: "VERIFIED" | "REJECTED"
  ) {
    setBusyBusinessId(businessId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/businesses/${businessId}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verificationStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Failed to update verification status.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: `Business marked as ${verificationStatus} and recorded in AuditLog.`,
      });
      await loadOverview(true);
    } catch {
      setFeedback({
        type: "error",
        message: "Network error updating business verification.",
      });
    } finally {
      setBusyBusinessId(null);
    }
  }

  const pendingCount = overview?.pendingBusinesses.length ?? 0;
  const activeShifts = overview?.activeShifts ?? [];
  const rescueShifts = overview?.rescueActiveShifts ?? [];
  const businesses = overview?.allBusinesses ?? [];
  const auditLogs = (overview?.recentAuditLogs ?? []).filter((log) => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      log.action.toLowerCase().includes(q) ||
      log.targetType.toLowerCase().includes(q) ||
      log.targetId.toLowerCase().includes(q) ||
      (log.actor?.name.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <DashboardShell
      roleLabel="ADMIN"
      title="Admin Governance Console"
      subtitle="Verify businesses, monitor emergency rescue shifts, and inspect immutable audit logs"
      tabs={[
        { id: "verifications", label: "Business Verifications", badge: pendingCount },
        {
          id: "monitor",
          label: "Shifts & Rescue Monitor",
          badge: rescueShifts.length,
        },
        { id: "audit", label: "Immutable Audit Log" },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={() => loadOverview(true)}
      refreshing={refreshing}
      feedback={feedback}
      onDismissFeedback={() => setFeedback(null)}
    >
      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-[#E2E8F0] bg-white py-20">
          <Loader2 className="h-6 w-6 animate-spin text-[#1D8CF8]" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Pending Verifications
                </span>
                <ShieldCheck className="h-4 w-4 text-amber-500" />
              </div>
              <p className="tabular-nums mt-2 text-3xl font-extrabold text-[#0B1221]">
                {pendingCount}
              </p>
            </div>

            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Active Shifts
                </span>
                <Briefcase className="h-4 w-4 text-[#1D8CF8]" />
              </div>
              <p className="tabular-nums mt-2 text-3xl font-extrabold text-[#0B1221]">
                {activeShifts.length}
              </p>
            </div>

            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Rescue Active Shifts
                </span>
                <AlertTriangle className="h-4 w-4 text-amber-600" />
              </div>
              <p className="tabular-nums mt-2 text-3xl font-extrabold text-[#0B1221]">
                {rescueShifts.length}
              </p>
            </div>

            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Total Bookings
                </span>
                <ClipboardCheck className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="tabular-nums mt-2 text-3xl font-extrabold text-[#0B1221]">
                {overview?.totalBookings ?? 0}
              </p>
            </div>
          </div>

          {/* Tab 1: Business Verification Queue */}
          {activeTab === "verifications" && (
            <div className="space-y-4">
              {businesses.length === 0 ? (
                <div className="rounded-3xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#475569]">
                  No registered businesses found.
                </div>
              ) : (
                businesses.map((biz) => {
                  const isBusy = busyBusinessId === biz.id;
                  return (
                    <div
                      key={biz.id}
                      className="rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-sm"
                    >
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-extrabold text-[#0B1221]">
                              {biz.businessName}
                            </h3>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${verificationBadgeClass(
                                biz.verificationStatus
                              )}`}
                            >
                              {biz.verificationStatus}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#475569]">
                            {biz.businessType} • Owner: {biz.user.name} ({biz.user.phone})
                          </p>
                          <p className="mt-1 text-xs text-[#475569]">
                            {biz.address}, {biz.area}, {biz.city}
                            {biz.gstOrRegNumber ? ` • Reg/GST: ${biz.gstOrRegNumber}` : ""}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            disabled={isBusy || biz.verificationStatus === "VERIFIED"}
                            onClick={() => handleVerifyBusiness(biz.id, "VERIFIED")}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#0F172A] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:opacity-45"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            Approve &amp; Verify
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || biz.verificationStatus === "REJECTED"}
                            onClick={() => handleVerifyBusiness(biz.id, "REJECTED")}
                            className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-5 py-2 text-xs font-bold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-45"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Tab 2: Platform Shifts & Rescue Monitor */}
          {activeTab === "monitor" && (
            <div className="space-y-6">
              {rescueShifts.length > 0 && (
                <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-amber-900">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    RESCUE_ACTIVE Shifts Requiring Attention ({rescueShifts.length})
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                    {rescueShifts.map((s) => (
                      <div
                        key={s.id}
                        className="rounded-2xl border border-amber-200 bg-white p-4"
                      >
                        <p className="text-sm font-bold text-[#0B1221]">{s.title}</p>
                        <p className="mt-1 text-xs text-[#475569]">
                          {s.business.businessName} • {s.area} •{" "}
                          {formatDateTime(s.startAt)}
                        </p>
                        <p className="tabular-nums mt-1 text-xs font-bold text-amber-700">
                          Booked: {s.bookedCount} / {s.capacity}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-sm">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[#1D8CF8]" />
                  <h2 className="text-lg font-extrabold text-[#0B1221]">
                    Live Platform Shifts ({activeShifts.length})
                  </h2>
                </div>
                {activeShifts.length === 0 ? (
                  <p className="mt-4 text-sm text-[#475569]">No active shifts right now.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                          <th className="py-2.5 pr-4 font-bold uppercase">Shift</th>
                          <th className="py-2.5 pr-4 font-bold uppercase">Business</th>
                          <th className="py-2.5 pr-4 font-bold uppercase">Area</th>
                          <th className="py-2.5 pr-4 font-bold uppercase">Start</th>
                          <th className="py-2.5 pr-4 font-bold uppercase">Capacity</th>
                          <th className="py-2.5 font-bold uppercase">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {activeShifts.map((s) => (
                          <tr key={s.id}>
                            <td className="py-3 pr-4 font-bold text-[#0B1221]">
                              {s.title}
                            </td>
                            <td className="py-3 pr-4 text-[#475569]">
                              {s.business.businessName}
                            </td>
                            <td className="py-3 pr-4 text-[#475569]">{s.area}</td>
                            <td className="py-3 pr-4 text-[#475569]">
                              {formatDateTime(s.startAt)}
                            </td>
                            <td className="tabular-nums py-3 pr-4 font-semibold text-[#0B1221]">
                              {s.bookedCount} / {s.capacity}
                            </td>
                            <td className="py-3">
                              <span className="rounded-full border border-[#BAE6FD] bg-[#EEF7FF] px-2.5 py-0.5 text-[11px] font-bold text-[#0369A1]">
                                {s.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Immutable Audit Log Trail */}
          {activeTab === "audit" && (
            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-sm">
              <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-lg font-extrabold text-[#0B1221]">
                  Immutable Audit Log Trail
                </h2>
                <div className="relative w-full sm:w-72">
                  <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#64748B]" />
                  <input
                    type="text"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Filter by action, actor, target..."
                    className="w-full rounded-xl border border-[#E2E8F0] py-2 pl-9 pr-3 text-xs outline-none focus:border-[#1D8CF8]"
                  />
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                      <th className="py-2.5 pr-4 font-bold uppercase">Timestamp</th>
                      <th className="py-2.5 pr-4 font-bold uppercase">Actor</th>
                      <th className="py-2.5 pr-4 font-bold uppercase">Action</th>
                      <th className="py-2.5 pr-4 font-bold uppercase">Target Type</th>
                      <th className="py-2.5 font-bold uppercase">Target ID</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="whitespace-nowrap py-3 pr-4 text-[#475569]">
                          {formatDateTime(log.createdAt)}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="font-bold text-[#0B1221]">
                            {log.actor?.name ?? "System"}
                          </span>
                          {log.actor?.role && (
                            <span className="ml-1.5 rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-bold text-[#475569]">
                              {log.actor.role}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="rounded-full border border-[#BAE6FD] bg-[#EEF7FF] px-2.5 py-0.5 text-[10px] font-extrabold text-[#0369A1]">
                            {log.action}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-semibold text-[#475569]">
                          {log.targetType}
                        </td>
                        <td className="py-3 font-mono text-[11px] text-[#64748B]">
                          {log.targetId}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
