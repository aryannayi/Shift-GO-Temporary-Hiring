"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
  X,
  Zap,
} from "lucide-react";
import DashboardShell, {
  type FeedbackBanner,
  formatDateTime,
  formatInr,
} from "@/components/dashboard/DashboardShell";

interface BusinessProfile {
  id: string;
  businessName: string;
  businessType: string;
  address: string;
  city: string;
  area: string;
  verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
}

interface ShiftItem {
  id: string;
  title: string;
  description: string;
  requiredSkills: string[];
  locationAddress: string;
  area: string;
  startAt: string;
  endAt: string;
  hourlyRate: string | number;
  capacity: number;
  bookedCount: number;
  status: string;
  _count?: {
    applications: number;
    offers: number;
    bookings: number;
  };
}

interface ShiftApplicant {
  id: string;
  status: string;
  aiMatchReason: string | null;
  aiMatchScore: number | null;
  appliedAt: string;
  worker: {
    id: string;
    skills: string[];
    preferredArea: string | null;
    rating: number;
    completedJobs: number;
    user: {
      id: string;
      name: string;
      phone: string;
    };
  };
}

interface ActiveBooking {
  id: string;
  status: string;
  checkInOtp: string;
  confirmedAt: string;
  shift: {
    id: string;
    title: string;
    startAt: string;
    endAt: string;
    area: string;
  };
  worker: {
    id: string;
    user: {
      id: string;
      name: string;
      phone: string;
    };
  };
  attendance: {
    scheduledHours: string | number;
    extraHoursProposed: string | number;
    extraHoursApproved: boolean;
    verifiedByOtp: boolean;
  } | null;
}

interface BusinessSummary {
  businessProfile: BusinessProfile;
  ownedShifts: ShiftItem[];
  activeBookings: ActiveBooking[];
  simulatedPayoutsIssued: number;
  rescueStatus: {
    rescueActiveCount: number;
  };
}

function getDefaultStartInput(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "OPEN":
      return "border-[#BAE6FD] bg-[#EEF7FF] text-[#0369A1]";
    case "FILLED":
    case "COMPLETED":
    case "CHECKED_IN":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "RESCUE_ACTIVE":
      return "border-amber-200 bg-amber-50 text-amber-700";
    default:
      return "border-slate-200 bg-slate-100 text-slate-700";
  }
}

export default function BusinessDashboardPage() {
  const [activeTab, setActiveTab] = useState("creator");
  const [summary, setSummary] = useState<BusinessSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  // Shift Creator Form
  const [title, setTitle] = useState("");
  const [businessType, setBusinessType] = useState("");
  const [area, setArea] = useState("");
  const [locationAddress, setLocationAddress] = useState("");
  const [startAt, setStartAt] = useState("");
  const [durationHours, setDurationHours] = useState(5);
  const [hourlyRate, setHourlyRate] = useState(220);
  const [capacity, setCapacity] = useState(2);
  const [notes, setNotes] = useState("");
  const [description, setDescription] = useState("");
  const [requiredSkills, setRequiredSkills] = useState<string[]>([]);
  const [newSkill, setNewSkill] = useState("");
  const [aiDraftUsed, setAiDraftUsed] = useState(false);
  const [draftingAi, setDraftingAi] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Applicant Drawer
  const [expandedShiftId, setExpandedShiftId] = useState<string | null>(null);
  const [applicantsByShift, setApplicantsByShift] = useState<
    Record<string, ShiftApplicant[]>
  >({});
  const [loadingApplicants, setLoadingApplicants] = useState<string | null>(null);
  const [sendingOfferKey, setSendingOfferKey] = useState<string | null>(null);

  // Live Ops Controls
  const [extraHoursInput, setExtraHoursInput] = useState<Record<string, number>>({});
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);

  const loadSummary = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await fetch("/api/dashboard/summary", { credentials: "include" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setFeedback({
          type: "error",
          message: err.error ?? "Failed to load business dashboard.",
        });
        return;
      }
      const data: BusinessSummary = await res.json();
      setSummary(data);

      setBusinessType((prev) => prev || data.businessProfile.businessType);
      setArea((prev) => prev || data.businessProfile.area);
      setLocationAddress((prev) => prev || data.businessProfile.address);
    } catch {
      setFeedback({
        type: "error",
        message: "Network error loading business dashboard.",
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      setStartAt((prev) => prev || getDefaultStartInput());
      void loadSummary();
    }, 0);
    return () => clearTimeout(id);
  }, [loadSummary]);

  async function handleDraftWithAi() {
    if (!title.trim()) {
      setFeedback({
        type: "error",
        message: "Enter a Job Title first so Gemini AI can draft the shift.",
      });
      return;
    }

    setDraftingAi(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/ai/job-description", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          businessType: businessType || "Local Business",
          area: area || "Ahmedabad",
          hourlyRate,
          durationHours,
          notes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Failed to draft with Gemini AI.",
        });
        return;
      }

      setDescription(data.description);
      setRequiredSkills(Array.isArray(data.requiredSkills) ? data.requiredSkills : []);
      setAiDraftUsed(true);
      setFeedback({
        type: "success",
        message: data.usedFallback
          ? "Draft generated using deterministic fallback. Review & edit before publishing."
          : "Gemini AI draft ready! Review and edit below before publishing.",
      });
    } catch {
      setFeedback({ type: "error", message: "Network error calling Gemini AI." });
    } finally {
      setDraftingAi(false);
    }
  }

  function handleAddSkill() {
    const trimmed = newSkill.trim();
    if (!trimmed) return;
    if (!requiredSkills.includes(trimmed)) {
      setRequiredSkills((prev) => [...prev, trimmed]);
    }
    setNewSkill("");
  }

  async function handlePublishShift(e: React.FormEvent) {
    e.preventDefault();
    if (requiredSkills.length === 0) {
      setFeedback({
        type: "error",
        message: "Add at least one required skill before publishing.",
      });
      return;
    }

    setPublishing(true);
    setFeedback(null);
    try {
      const startDate = new Date(startAt);
      const endDate = new Date(startDate.getTime() + durationHours * 60 * 60 * 1000);

      const res = await fetch("/api/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          requiredSkills,
          locationAddress,
          area,
          startAt: startDate.toISOString(),
          endAt: endDate.toISOString(),
          hourlyRate,
          capacity,
          aiDraftUsed,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Failed to publish shift.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: `Shift "${data.shift.title}" published and is now OPEN for workers.`,
      });
      setTitle("");
      setDescription("");
      setNotes("");
      setRequiredSkills([]);
      setAiDraftUsed(false);
      await loadSummary(true);
      setActiveTab("shifts");
    } catch {
      setFeedback({ type: "error", message: "Network error publishing shift." });
    } finally {
      setPublishing(false);
    }
  }

  async function handleToggleApplicants(shiftId: string) {
    if (expandedShiftId === shiftId) {
      setExpandedShiftId(null);
      return;
    }

    setExpandedShiftId(shiftId);
    setLoadingApplicants(shiftId);
    try {
      const res = await fetch(`/api/shifts/${shiftId}`, { credentials: "include" });
      const data = await res.json();
      if (res.ok) {
        setApplicantsByShift((prev) => ({
          ...prev,
          [shiftId]: Array.isArray(data.applications) ? data.applications : [],
        }));
      }
    } finally {
      setLoadingApplicants(null);
    }
  }

  async function handleSendOffer(shiftId: string, workerId: string) {
    const key = `${shiftId}:${workerId}`;
    setSendingOfferKey(key);
    setFeedback(null);
    try {
      const res = await fetch(`/api/shifts/${shiftId}/offers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workerId, expiresInMinutes: 30, isRescue: false }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Failed to send offer.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: "Time-limited 30-minute offer sent to worker.",
      });
      await loadSummary(true);
      await handleToggleApplicants(shiftId);
    } catch {
      setFeedback({ type: "error", message: "Network error sending offer." });
    } finally {
      setSendingOfferKey(null);
    }
  }

  async function handleProposeExtraHours(bookingId: string) {
    const hours = extraHoursInput[bookingId] ?? 1;
    setBusyBookingId(bookingId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/extra-hours`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ extraHoursProposed: hours }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Failed to propose extra hours.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: `Proposed ${hours} extra hour(s). Waiting for worker approval.`,
      });
      await loadSummary(true);
    } catch {
      setFeedback({ type: "error", message: "Network error proposing extra hours." });
    } finally {
      setBusyBookingId(null);
    }
  }

  async function handleSimulateDropout(bookingId: string) {
    setBusyBookingId(bookingId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cancelReason: "Simulated manager dropout / emergency rescue test",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Failed to trigger emergency rescue.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: `Booking cancelled & RESCUE_ACTIVE triggered! Sent ${data.rescueOffersSent ?? 0} urgent 15-minute replacement offer(s).`,
      });
      await loadSummary(true);
    } catch {
      setFeedback({ type: "error", message: "Network error triggering rescue." });
    } finally {
      setBusyBookingId(null);
    }
  }

  const profile = summary?.businessProfile;
  const isVerified = profile?.verificationStatus === "VERIFIED";
  const shifts = summary?.ownedShifts ?? [];
  const activeBookings = summary?.activeBookings ?? [];
  const activeShiftsCount = shifts.filter((s) =>
    ["OPEN", "FILLED", "IN_PROGRESS", "RESCUE_ACTIVE"].includes(s.status)
  ).length;
  const rescueCount = summary?.rescueStatus?.rescueActiveCount ?? 0;

  return (
    <DashboardShell
      roleLabel="BUSINESS"
      title={profile ? profile.businessName : "Business Operations"}
      subtitle={
        profile
          ? `${profile.businessType} • ${profile.area}, ${profile.city}`
          : "Publish shifts, review AI-matched applicants, and manage live check-ins"
      }
      tabs={[
        { id: "creator", label: "AI Shift Creator" },
        { id: "shifts", label: "My Shifts & Applicants", badge: shifts.length },
        { id: "ops", label: "Live Ops, OTPs & Rescue", badge: activeBookings.length },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={() => loadSummary(true)}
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
          {/* Verification Banner */}
          {profile && !isVerified && (
            <div className="flex items-start gap-3 rounded-3xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <h2 className="text-sm font-extrabold">
                  Admin Verification Required ({profile.verificationStatus})
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-amber-800">
                  Your business profile must be verified by a ShiftGo Admin before you can
                  publish shifts. Sign in as Admin to approve this business from the Governance
                  Console.
                </p>
              </div>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Active Shifts
                </span>
                <Briefcase className="h-4 w-4 text-[#1D8CF8]" />
              </div>
              <p className="tabular-nums mt-2 text-3xl font-extrabold text-[#0B1221]">
                {activeShiftsCount}
              </p>
            </div>

            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Confirmed Workers
                </span>
                <Users className="h-4 w-4 text-[#1D8CF8]" />
              </div>
              <p className="tabular-nums mt-2 text-3xl font-extrabold text-[#0B1221]">
                {activeBookings.length}
              </p>
            </div>

            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Rescue Alerts
                </span>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              </div>
              <p className="tabular-nums mt-2 text-3xl font-extrabold text-[#0B1221]">
                {rescueCount}
              </p>
            </div>

            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Simulated Payouts
                </span>
                <IndianRupee className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="tabular-nums mt-2 text-3xl font-extrabold text-[#0B1221]">
                {formatInr(summary?.simulatedPayoutsIssued ?? 0)}
              </p>
            </div>
          </div>

          {/* Tab 1: AI Shift Creator */}
          {activeTab === "creator" && (
            <motion.form
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              onSubmit={handlePublishShift}
              className="rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                <div>
                  <h2 className="text-lg font-extrabold text-[#0B1221]">
                    AI-Assisted Shift Creator
                  </h2>
                  <p className="text-xs text-[#475569]">
                    Draft with Gemini 2.5 Flash, review every word, and publish when ready.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BAE6FD] bg-[#EEF7FF] px-3 py-1 text-xs font-bold text-[#0369A1]">
                  <Sparkles className="h-3.5 w-3.5 text-[#1D8CF8]" />
                  Human Review Required — AI Never Auto-Publishes
                </span>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Job Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Evening POS Cashier"
                    className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Business Type *
                  </label>
                  <input
                    type="text"
                    required
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Area *
                  </label>
                  <input
                    type="text"
                    required
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="Navrangpura"
                    className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Start Date &amp; Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={startAt}
                    onChange={(e) => setStartAt(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 sm:col-span-2 lg:col-span-2">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                      Hours *
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={16}
                      step={0.5}
                      required
                      value={durationHours}
                      onChange={(e) => setDurationHours(Number(e.target.value))}
                      className="tabular-nums mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                      Rate (₹/hr) *
                    </label>
                    <input
                      type="number"
                      min={100}
                      max={5000}
                      required
                      value={hourlyRate}
                      onChange={(e) => setHourlyRate(Number(e.target.value))}
                      className="tabular-nums mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                      Capacity *
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      required
                      value={capacity}
                      onChange={(e) => setCapacity(Number(e.target.value))}
                      className="tabular-nums mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Location Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={locationAddress}
                    onChange={(e) => setLocationAddress(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Quick Bullet Notes for AI
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. UPI & card billing, rush hour counter"
                    className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                  />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleDraftWithAi}
                  disabled={draftingAi}
                  className="inline-flex items-center gap-2 rounded-full border border-[#BAE6FD] bg-[#EEF7FF] px-5 py-2.5 text-xs font-bold text-[#0369A1] transition-colors hover:bg-[#D9EEFF] disabled:opacity-60"
                >
                  {draftingAi ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-[#1D8CF8]" />
                  )}
                  {draftingAi ? "Drafting with Gemini AI..." : "Draft with Gemini AI"}
                </button>
              </div>

              <div className="mt-5">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Shift Description (Editable) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe duties, dress code, and arrival instructions..."
                  className="mt-1.5 w-full rounded-2xl border border-[#E2E8F0] p-3.5 text-sm outline-none focus:border-[#1D8CF8]"
                />
              </div>

              <div className="mt-4">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Required Skills *
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {requiredSkills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#BAE6FD] bg-[#EEF7FF] px-3 py-1 text-xs font-semibold text-[#0369A1]"
                    >
                      {skill}
                      <button
                        type="button"
                        onClick={() =>
                          setRequiredSkills((prev) => prev.filter((s) => s !== skill))
                        }
                        aria-label={`Remove ${skill}`}
                        className="hover:text-red-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="mt-2.5 flex gap-2">
                  <input
                    type="text"
                    value={newSkill}
                    onChange={(e) => setNewSkill(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddSkill();
                      }
                    }}
                    placeholder="Add a skill tag (e.g. POS Billing)"
                    className="w-full max-w-xs rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs outline-none focus:border-[#1D8CF8]"
                  />
                  <button
                    type="button"
                    onClick={handleAddSkill}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#0B1221] hover:border-[#1D8CF8]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
              </div>

              <div className="mt-6 flex justify-end border-t border-[#E2E8F0] pt-5">
                <button
                  type="submit"
                  disabled={publishing || !isVerified}
                  className="inline-flex items-center gap-2 rounded-full bg-[#0F172A] px-7 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1E293B] disabled:opacity-50"
                >
                  {publishing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Publishing Shift...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Publish Shift
                    </>
                  )}
                </button>
              </div>
            </motion.form>
          )}

          {/* Tab 2: My Shifts & Applicant Review */}
          {activeTab === "shifts" && (
            <div className="space-y-4">
              {shifts.length === 0 ? (
                <div className="rounded-3xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#475569]">
                  No shifts posted yet. Use the AI Shift Creator tab to publish your first shift.
                </div>
              ) : (
                shifts.map((shift) => {
                  const pct = Math.min(
                    100,
                    Math.round((shift.bookedCount / Math.max(1, shift.capacity)) * 100)
                  );
                  const isExpanded = expandedShiftId === shift.id;
                  const applicants = applicantsByShift[shift.id] ?? [];

                  return (
                    <div
                      key={shift.id}
                      className="overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-extrabold text-[#0B1221]">
                              {shift.title}
                            </h3>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getStatusBadgeClass(
                                shift.status
                              )}`}
                            >
                              {shift.status}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#475569]">
                            {shift.area} • {formatDateTime(shift.startAt)} →{" "}
                            {formatDateTime(shift.endAt)} •{" "}
                            <span className="tabular-nums font-bold text-[#0B1221]">
                              ₹{Number(shift.hourlyRate)}/hr
                            </span>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <div className="min-w-[140px]">
                            <div className="flex justify-between text-xs font-semibold">
                              <span className="text-[#475569]">Capacity</span>
                              <span className="tabular-nums text-[#0B1221]">
                                {shift.bookedCount} / {shift.capacity}
                              </span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                              <div
                                className="h-full rounded-full bg-[#1D8CF8] transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleApplicants(shift.id)}
                            className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-xs font-bold text-[#0B1221] transition-colors hover:border-[#1D8CF8] hover:text-[#1D8CF8]"
                          >
                            {isExpanded
                              ? "Hide Applicants"
                              : `Review Applicants (${shift._count?.applications ?? 0})`}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-5 border-t border-[#E2E8F0] pt-5">
                          {loadingApplicants === shift.id ? (
                            <div className="flex items-center gap-2 text-xs text-[#475569]">
                              <Loader2 className="h-4 w-4 animate-spin text-[#1D8CF8]" />
                              Loading applicants...
                            </div>
                          ) : applicants.length === 0 ? (
                            <p className="text-xs text-[#64748B]">
                              No worker applications yet for this shift.
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                              {applicants.map((app) => {
                                const offerKey = `${shift.id}:${app.worker.id}`;
                                return (
                                  <div
                                    key={app.id}
                                    className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div>
                                        <p className="text-sm font-bold text-[#0B1221]">
                                          {app.worker.user.name}
                                        </p>
                                        <p className="text-xs text-[#475569]">
                                          {app.worker.preferredArea ?? "Ahmedabad"} •{" "}
                                          {app.worker.completedJobs} jobs • ★{" "}
                                          {app.worker.rating.toFixed(1)}
                                        </p>
                                      </div>
                                      {app.aiMatchScore !== null && (
                                        <span className="tabular-nums rounded-full border border-[#BAE6FD] bg-[#EEF7FF] px-2.5 py-1 text-xs font-extrabold text-[#0369A1]">
                                          {Math.round(app.aiMatchScore)}% Match
                                        </span>
                                      )}
                                    </div>

                                    {app.aiMatchReason && (
                                      <p className="mt-2.5 rounded-xl border border-[#E2E8F0] bg-white p-2.5 text-xs leading-relaxed text-[#475569]">
                                        {app.aiMatchReason}
                                      </p>
                                    )}

                                    <div className="mt-3 flex flex-wrap gap-1.5">
                                      {app.worker.skills.map((s) => (
                                        <span
                                          key={s}
                                          className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#0B1221] border border-[#E2E8F0]"
                                        >
                                          {s}
                                        </span>
                                      ))}
                                    </div>

                                    <div className="mt-4 flex items-center justify-between gap-2">
                                      <span className="text-[11px] font-bold uppercase text-[#64748B]">
                                        Status: {app.status}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleSendOffer(shift.id, app.worker.id)
                                        }
                                        disabled={sendingOfferKey === offerKey}
                                        className="inline-flex items-center gap-1.5 rounded-full bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60"
                                      >
                                        {sendingOfferKey === offerKey ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                          <Send className="h-3.5 w-3.5" />
                                        )}
                                        Send Time-Limited Offer (30m)
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Tab 3: Live Shift Operations, OTPs & Emergency Rescue */}
          {activeTab === "ops" && (
            <div className="space-y-4">
              {activeBookings.length === 0 ? (
                <div className="rounded-3xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#475569]">
                  No active confirmed or checked-in bookings right now.
                </div>
              ) : (
                activeBookings.map((booking) => {
                  const isBusy = busyBookingId === booking.id;
                  const proposedValue = extraHoursInput[booking.id] ?? 1;

                  return (
                    <div
                      key={booking.id}
                      className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6"
                    >
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-extrabold text-[#0B1221]">
                              {booking.worker.user.name}
                            </h3>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getStatusBadgeClass(
                                booking.status
                              )}`}
                            >
                              {booking.status}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#475569]">
                            {booking.shift.title} • {booking.shift.area} •{" "}
                            {formatDateTime(booking.shift.startAt)}
                          </p>
                          {booking.attendance && Number(booking.attendance.extraHoursProposed) > 0 && (
                            <p className="mt-1.5 text-xs font-semibold text-[#0369A1]">
                              Extra hours proposed:{" "}
                              {Number(booking.attendance.extraHoursProposed)}h (
                              {booking.attendance.extraHoursApproved
                                ? "Approved by worker ✓"
                                : "Pending worker approval"}
                              )
                            </p>
                          )}
                        </div>

                        {/* 6-Digit Check-in OTP */}
                        <div className="flex items-center gap-3 rounded-2xl border border-[#BAE6FD] bg-[#EEF7FF] px-4 py-2.5">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#0369A1]">
                              6-Digit Check-In OTP
                            </p>
                            <p className="tabular-nums text-xl font-extrabold tracking-[0.2em] text-[#0B1221]">
                              {booking.checkInOtp}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 flex flex-col gap-3 border-t border-[#E2E8F0] pt-4 sm:flex-row sm:items-center sm:justify-between">
                        {/* Propose Extra Hours */}
                        <div className="flex flex-wrap items-center gap-2">
                          <Clock className="h-4 w-4 text-[#1D8CF8]" />
                          <span className="text-xs font-bold text-[#0B1221]">
                            Extra Hours:
                          </span>
                          <select
                            value={proposedValue}
                            onChange={(e) =>
                              setExtraHoursInput((prev) => ({
                                ...prev,
                                [booking.id]: Number(e.target.value),
                              }))
                            }
                            className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-[#1D8CF8]"
                          >
                            {[0.5, 1, 1.5, 2, 3, 4].map((h) => (
                              <option key={h} value={h}>
                                +{h} hr{h > 1 ? "s" : ""}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleProposeExtraHours(booking.id)}
                            className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-1.5 text-xs font-bold text-[#0B1221] hover:border-[#1D8CF8] hover:text-[#1D8CF8] disabled:opacity-50"
                          >
                            Propose Extra Hours
                          </button>
                        </div>

                        {/* Simulate Dropout / Trigger Emergency Rescue */}
                        {booking.status === "CONFIRMED" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSimulateDropout(booking.id)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Zap className="h-3.5 w-3.5" />
                            )}
                            Simulate Dropout / Trigger Emergency Rescue
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
