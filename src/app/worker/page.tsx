"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Timer,
  Zap,
} from "lucide-react";
import DashboardShell, {
  type FeedbackBanner,
  formatDateTime,
  formatInr,
} from "@/components/dashboard/DashboardShell";

interface WorkerProfile {
  id: string;
  skills: string[];
  preferredArea: string | null;
  city: string;
  rating: number;
  completedJobs: number;
}

interface DiscoveryShift {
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
  matchScore: number | null;
  matchReason: string | null;
  hasApplied: boolean;
  applicationStatus: string | null;
  hasBooked: boolean;
  bookingStatus: string | null;
  business: {
    id: string;
    businessName: string;
    businessType: string;
    area: string;
    verificationStatus: string;
  };
}

interface WorkerOffer {
  id: string;
  agreedRate: string | number;
  termsVersion: string;
  isRescue: boolean;
  status: string;
  expiresAt: string;
  shift: {
    id: string;
    title: string;
    locationAddress: string;
    area: string;
    startAt: string;
    endAt: string;
    business: {
      businessName: string;
      businessType: string;
    };
  };
}

interface ActiveBooking {
  id: string;
  status: string;
  confirmedAt: string;
  shift: {
    id: string;
    title: string;
    startAt: string;
    endAt: string;
    area: string;
    hourlyRate: string | number;
    business: {
      businessName: string;
      address: string;
    };
  };
  attendance: {
    scheduledHours: string | number;
    extraHoursProposed: string | number;
    extraHoursApproved: boolean;
    verifiedByOtp: boolean;
  } | null;
}

interface EarningsItem {
  id: string;
  baseAmount: string | number;
  extraAmount: string | number;
  totalAmount: string | number;
  currency: string;
  isSimulated: boolean;
  recordedAt: string;
  booking: {
    id: string;
    shift: {
      title: string;
      area: string;
    };
  };
}

interface WorkerSummary {
  workerProfile: WorkerProfile;
  activeBookings: ActiveBooking[];
  earningsHistory: EarningsItem[];
  totalEarnings: number;
}

const AREA_FILTERS = [
  "All",
  "Navrangpura",
  "Satellite",
  "Law Garden",
  "SG Highway",
  "Prahlad Nagar",
  "Vastrapur",
];

function formatCountdown(expiresAt: string, nowMs: number): string {
  if (!nowMs) return "--:--";
  const diffSec = Math.max(
    0,
    Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000)
  );
  const mins = String(Math.floor(diffSec / 60)).padStart(2, "0");
  const secs = String(diffSec % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export default function WorkerDashboardPage() {
  const [activeTab, setActiveTab] = useState("discover");
  const [summary, setSummary] = useState<WorkerSummary | null>(null);
  const [shifts, setShifts] = useState<DiscoveryShift[]>([]);
  const [offers, setOffers] = useState<WorkerOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  // Filters
  const [areaFilter, setAreaFilter] = useState("All");
  const [skillFilter, setSkillFilter] = useState("");
  const [queryFilter, setQueryFilter] = useState("");

  // Action states
  const [applyingShiftId, setApplyingShiftId] = useState<string | null>(null);
  const [acceptingOfferId, setAcceptingOfferId] = useState<string | null>(null);
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);

  // Live 1s ticker for offer countdowns
  const [nowMs, setNowMs] = useState(0);
  useEffect(() => {
    const initId = setTimeout(() => setNowMs(Date.now()), 0);
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearTimeout(initId);
      clearInterval(timer);
    };
  }, []);

  const loadAll = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      try {
        const params = new URLSearchParams();
        if (areaFilter !== "All") params.set("area", areaFilter);
        if (skillFilter.trim()) params.set("skill", skillFilter.trim());
        if (queryFilter.trim()) params.set("q", queryFilter.trim());

        const [summaryRes, shiftsRes, offersRes] = await Promise.all([
          fetch("/api/dashboard/summary", { credentials: "include" }),
          fetch(`/api/shifts?${params.toString()}`, { credentials: "include" }),
          fetch("/api/worker/offers", { credentials: "include" }),
        ]);

        if (summaryRes.ok) {
          setSummary(await summaryRes.json());
        }
        if (shiftsRes.ok) {
          const sData = await shiftsRes.json();
          setShifts(Array.isArray(sData.shifts) ? sData.shifts : []);
        }
        if (offersRes.ok) {
          const oData = await offersRes.json();
          setOffers(Array.isArray(oData.offers) ? oData.offers : []);
        }
      } catch {
        setFeedback({
          type: "error",
          message: "Failed to load worker dashboard data.",
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [areaFilter, skillFilter, queryFilter]
  );

  useEffect(() => {
    const id = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(id);
  }, [loadAll]);

  async function handleApply(shiftId: string) {
    setApplyingShiftId(shiftId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/shifts/${shiftId}/apply`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Could not submit application.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: "Application submitted! The business has been notified.",
      });
      await loadAll(true);
    } catch {
      setFeedback({ type: "error", message: "Network error applying to shift." });
    } finally {
      setApplyingShiftId(null);
    }
  }

  async function handleAcceptOffer(offerId: string) {
    setAcceptingOfferId(offerId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/offers/${offerId}/accept`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Failed to lock shift offer.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message:
          "Shift locked atomically! Check the Active Shifts & Earnings tab for OTP check-in.",
      });
      await loadAll(true);
      setActiveTab("bookings");
    } catch {
      setFeedback({ type: "error", message: "Network error accepting offer." });
    } finally {
      setAcceptingOfferId(null);
    }
  }

  async function handleCheckIn(bookingId: string) {
    const otp = (otpInputs[bookingId] ?? "").trim();
    if (otp.length !== 6) {
      setFeedback({ type: "error", message: "Enter the 6-digit OTP from the manager." });
      return;
    }

    setBusyBookingId(bookingId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/check-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Invalid OTP.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: "OTP verified! You are now CHECKED_IN for this shift.",
      });
      await loadAll(true);
    } catch {
      setFeedback({ type: "error", message: "Network error checking in." });
    } finally {
      setBusyBookingId(null);
    }
  }

  async function handleCheckOut(bookingId: string) {
    setBusyBookingId(bookingId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/check-out`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Failed to check out.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: "Shift completed! Simulated INR earnings have been recorded.",
      });
      await loadAll(true);
    } catch {
      setFeedback({ type: "error", message: "Network error checking out." });
    } finally {
      setBusyBookingId(null);
    }
  }

  async function handleApproveExtraHours(bookingId: string) {
    setBusyBookingId(bookingId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/extra-hours`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approve: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Failed to approve extra hours.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: "Extra hours approved! They will be included in your payout.",
      });
      await loadAll(true);
    } catch {
      setFeedback({ type: "error", message: "Network error approving extra hours." });
    } finally {
      setBusyBookingId(null);
    }
  }

  async function handleCancelBooking(bookingId: string) {
    setBusyBookingId(bookingId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cancelReason: "Worker unable to attend shift" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Failed to cancel booking.",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: `Booking cancelled. Emergency Rescue dispatched ${data.rescueOffersSent ?? 0} replacement offer(s).`,
      });
      await loadAll(true);
    } catch {
      setFeedback({ type: "error", message: "Network error cancelling booking." });
    } finally {
      setBusyBookingId(null);
    }
  }

  const profile = summary?.workerProfile;
  const activeBookings = summary?.activeBookings ?? [];
  const earningsHistory = summary?.earningsHistory ?? [];
  const pendingOffersCount = offers.filter((o) => o.status === "PENDING").length;

  return (
    <DashboardShell
      roleLabel="WORKER"
      title="Worker Shift Hub"
      subtitle={
        profile
          ? `${profile.preferredArea ?? "Ahmedabad"} • ${profile.skills.join(", ") || "General Shifts"}`
          : "Discover nearby shifts, lock time-limited offers, and track OTP attendance"
      }
      tabs={[
        { id: "discover", label: "Nearby Shifts", badge: shifts.length },
        { id: "offers", label: "Offers & Agreements", badge: pendingOffersCount },
        {
          id: "bookings",
          label: "Active Shifts & Earnings",
          badge: activeBookings.length,
        },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={() => loadAll(true)}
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
                  Completed Shifts
                </span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="tabular-nums mt-2 text-3xl font-extrabold text-[#0B1221]">
                {profile?.completedJobs ?? 0}
              </p>
            </div>

            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Worker Rating
                </span>
                <Award className="h-4 w-4 text-amber-500" />
              </div>
              <p className="tabular-nums mt-2 text-3xl font-extrabold text-[#0B1221]">
                {(profile?.rating ?? 0).toFixed(1)} ★
              </p>
            </div>

            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Active Bookings
                </span>
                <Briefcase className="h-4 w-4 text-[#1D8CF8]" />
              </div>
              <p className="tabular-nums mt-2 text-3xl font-extrabold text-[#0B1221]">
                {activeBookings.length}
              </p>
            </div>

            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Simulated Earnings
                </span>
                <IndianRupee className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="tabular-nums mt-2 text-3xl font-extrabold text-[#0B1221]">
                {formatInr(summary?.totalEarnings ?? 0)}
              </p>
            </div>
          </div>

          {/* Tab 1: Nearby Shift Discovery */}
          {activeTab === "discover" && (
            <div className="space-y-5">
              {/* Filter Bar */}
              <div className="rounded-3xl border border-[#E2E8F0] bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap gap-2">
                  {AREA_FILTERS.map((area) => (
                    <button
                      key={area}
                      type="button"
                      onClick={() => setAreaFilter(area)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                        areaFilter === area
                          ? "bg-[#0F172A] text-white"
                          : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0B1221]"
                      }`}
                    >
                      {area}
                    </button>
                  ))}
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="relative">
                    <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#64748B]" />
                    <input
                      type="text"
                      value={queryFilter}
                      onChange={(e) => setQueryFilter(e.target.value)}
                      placeholder="Search shift title or description..."
                      className="w-full rounded-xl border border-[#E2E8F0] py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-[#1D8CF8]"
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      value={skillFilter}
                      onChange={(e) => setSkillFilter(e.target.value)}
                      placeholder="Filter by skill (e.g. POS Billing, Espresso)..."
                      className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                    />
                  </div>
                </div>
              </div>

              {/* Shifts Grid */}
              {shifts.length === 0 ? (
                <div className="rounded-3xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#475569]">
                  No open shifts match your current filters.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {shifts.map((shift) => {
                    const spotsLeft = Math.max(0, shift.capacity - shift.bookedCount);
                    const isApplying = applyingShiftId === shift.id;

                    return (
                      <motion.div
                        key={shift.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex flex-col justify-between rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-sm"
                      >
                        <div>
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-lg font-extrabold text-[#0B1221]">
                                  {shift.title}
                                </h3>
                                {shift.status === "RESCUE_ACTIVE" && (
                                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                                    RESCUE
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                                <span className="font-semibold text-[#0B1221]">
                                  {shift.business.businessName}
                                </span>
                                {shift.business.verificationStatus === "VERIFIED" && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                    <ShieldCheck className="h-3 w-3" />
                                    Verified
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="h-3 w-3 text-[#1D8CF8]" />
                                  {shift.area}
                                </span>
                              </div>
                            </div>

                            <div className="text-right">
                              <p className="tabular-nums text-lg font-extrabold text-[#0B1221]">
                                ₹{Number(shift.hourlyRate)}/hr
                              </p>
                              <p className="tabular-nums text-xs font-semibold text-[#1D8CF8]">
                                {spotsLeft} spot{spotsLeft === 1 ? "" : "s"} left
                              </p>
                            </div>
                          </div>

                          <p className="mt-3 text-xs font-medium text-[#475569]">
                            {formatDateTime(shift.startAt)} → {formatDateTime(shift.endAt)}
                          </p>
                          <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                            {shift.description}
                          </p>

                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {shift.requiredSkills.map((s) => (
                              <span
                                key={s}
                                className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#0B1221]"
                              >
                                {s}
                              </span>
                            ))}
                          </div>

                          {/* AI Match Callout */}
                          {shift.matchScore !== null && shift.matchReason && (
                            <div className="mt-4 rounded-2xl border border-[#BAE6FD] bg-[#EEF7FF]/70 p-3.5">
                              <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0369A1]">
                                  <Sparkles className="h-3.5 w-3.5 text-[#1D8CF8]" />
                                  AI Fit Explanation
                                </span>
                                <span className="tabular-nums rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-[#1D8CF8]">
                                  {Math.round(shift.matchScore)}% Match
                                </span>
                              </div>
                              <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                                {shift.matchReason}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="mt-5 flex items-center justify-end border-t border-[#E2E8F0] pt-4">
                          {shift.hasBooked ? (
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700">
                              Booked ({shift.bookingStatus})
                            </span>
                          ) : shift.hasApplied ? (
                            <span className="rounded-full border border-[#BAE6FD] bg-[#EEF7FF] px-4 py-2 text-xs font-bold text-[#0369A1]">
                              Applied ({shift.applicationStatus})
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isApplying}
                              onClick={() => handleApply(shift.id)}
                              className="inline-flex items-center gap-2 rounded-full bg-[#0F172A] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:opacity-60"
                            >
                              {isApplying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                              Apply Now
                            </button>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Time-Limited Offers & Agreements */}
          {activeTab === "offers" && (
            <div className="space-y-4">
              {offers.length === 0 ? (
                <div className="rounded-3xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#475569]">
                  No shift offers yet. Apply to nearby shifts to receive time-limited offers.
                </div>
              ) : (
                offers.map((offer) => {
                  const isPending = offer.status === "PENDING";
                  const isAccepting = acceptingOfferId === offer.id;
                  const countdown = formatCountdown(offer.expiresAt, nowMs);

                  return (
                    <div
                      key={offer.id}
                      className={`overflow-hidden rounded-3xl border bg-white shadow-sm ${
                        offer.isRescue && isPending
                          ? "border-amber-300 ring-2 ring-amber-100"
                          : "border-[#E2E8F0]"
                      }`}
                    >
                      {offer.isRescue && (
                        <div className="flex items-center justify-between bg-amber-50 px-6 py-2.5 text-xs font-extrabold text-amber-800 border-b border-amber-200">
                          <span className="inline-flex items-center gap-1.5">
                            <Zap className="h-4 w-4 text-amber-600" />
                            EMERGENCY RESCUE OFFER — URGENT STANDBY COVER
                          </span>
                          {isPending && (
                            <span className="tabular-nums rounded-full bg-white px-2.5 py-0.5 text-amber-700 border border-amber-200">
                              Expires in {countdown}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="p-6">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-lg font-extrabold text-[#0B1221]">
                                {offer.shift.title}
                              </h3>
                              <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-bold text-[#475569]">
                                {offer.status}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[#475569]">
                              {offer.shift.business.businessName} • {offer.shift.area}
                            </p>
                          </div>

                          {isPending && !offer.isRescue && (
                            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#BAE6FD] bg-[#EEF7FF] px-3.5 py-1.5 text-xs font-bold text-[#0369A1]">
                              <Timer className="h-3.5 w-3.5" />
                              <span className="tabular-nums">Expires in {countdown}</span>
                            </div>
                          )}
                        </div>

                        {/* Work Agreement Terms */}
                        <div className="mt-4 grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs sm:grid-cols-3">
                          <div>
                            <span className="font-bold uppercase text-[#64748B]">
                              Locked Rate
                            </span>
                            <p className="tabular-nums mt-0.5 text-sm font-extrabold text-[#0B1221]">
                              ₹{Number(offer.agreedRate)}/hr
                            </p>
                          </div>
                          <div>
                            <span className="font-bold uppercase text-[#64748B]">
                              Shift Window
                            </span>
                            <p className="mt-0.5 font-semibold text-[#0B1221]">
                              {formatDateTime(offer.shift.startAt)} →{" "}
                              {formatDateTime(offer.shift.endAt)}
                            </p>
                          </div>
                          <div>
                            <span className="font-bold uppercase text-[#64748B]">
                              Agreement Version
                            </span>
                            <p className="mt-0.5 font-semibold text-[#0B1221]">
                              {offer.termsVersion} • {offer.shift.locationAddress}
                            </p>
                          </div>
                        </div>

                        {isPending && (
                          <div className="mt-5 flex justify-end">
                            <button
                              type="button"
                              disabled={isAccepting}
                              onClick={() => handleAcceptOffer(offer.id)}
                              className="inline-flex items-center gap-2 rounded-full bg-[#0F172A] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1E293B] disabled:opacity-60"
                            >
                              {isAccepting ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-4 w-4" />
                              )}
                              Accept &amp; Lock Shift
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Tab 3: Active Shifts, OTP Check-in/Out & Earnings */}
          {activeTab === "bookings" && (
            <div className="space-y-8">
              {/* Active Bookings */}
              <div className="space-y-4">
                <h2 className="text-lg font-extrabold text-[#0B1221]">
                  Active Bookings &amp; OTP Check-In
                </h2>
                {activeBookings.length === 0 ? (
                  <div className="rounded-3xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#475569]">
                    No active confirmed or checked-in bookings.
                  </div>
                ) : (
                  activeBookings.map((booking) => {
                    const isBusy = busyBookingId === booking.id;
                    const extraProposed = Number(
                      booking.attendance?.extraHoursProposed ?? 0
                    );
                    const needsExtraApproval =
                      extraProposed > 0 && !booking.attendance?.extraHoursApproved;

                    return (
                      <div
                        key={booking.id}
                        className="rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-sm"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-extrabold text-[#0B1221]">
                                {booking.shift.title}
                              </h3>
                              <span className="rounded-full border border-[#BAE6FD] bg-[#EEF7FF] px-2.5 py-0.5 text-[11px] font-bold text-[#0369A1]">
                                {booking.status}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[#475569]">
                              {booking.shift.business.businessName} •{" "}
                              {booking.shift.business.address}
                            </p>
                            <p className="mt-0.5 text-xs text-[#475569]">
                              {formatDateTime(booking.shift.startAt)} →{" "}
                              {formatDateTime(booking.shift.endAt)}
                            </p>
                          </div>
                        </div>

                        {needsExtraApproval && (
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                            <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                              <Clock className="h-4 w-4 text-amber-600" />
                              Business proposed +{extraProposed} extra hour(s) for this shift.
                            </div>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleApproveExtraHours(booking.id)}
                              className="rounded-full bg-[#0F172A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
                            >
                              Approve Extra Hours
                            </button>
                          </div>
                        )}

                        <div className="mt-5 flex flex-col gap-3 border-t border-[#E2E8F0] pt-4 sm:flex-row sm:items-center sm:justify-between">
                          {booking.status === "CONFIRMED" ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                maxLength={6}
                                value={otpInputs[booking.id] ?? ""}
                                onChange={(e) =>
                                  setOtpInputs((prev) => ({
                                    ...prev,
                                    [booking.id]: e.target.value,
                                  }))
                                }
                                placeholder="6-digit OTP"
                                className="tabular-nums w-36 rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm font-bold tracking-widest outline-none focus:border-[#1D8CF8]"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleCheckIn(booking.id)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#1D8CF8] px-5 py-2 text-xs font-bold text-white hover:bg-[#2563EB] disabled:opacity-50"
                              >
                                {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                Verify OTP &amp; Check In
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleCheckOut(booking.id)}
                              className="inline-flex items-center gap-2 rounded-full bg-[#0F172A] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
                            >
                              {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                              Complete Shift &amp; Check Out
                            </button>
                          )}

                          {booking.status === "CONFIRMED" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleCancelBooking(booking.id)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                            >
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Cancel Booking (Triggers Rescue)
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Simulated Earnings Ledger */}
              <div className="rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4">
                  <h2 className="text-lg font-extrabold text-[#0B1221]">
                    Simulated Earnings Ledger
                  </h2>
                  <span className="rounded-full border border-[#BAE6FD] bg-[#EEF7FF] px-3 py-1 text-[11px] font-bold text-[#0369A1]">
                    Simulated Earnings Record (No Bank Transfer)
                  </span>
                </div>

                {earningsHistory.length === 0 ? (
                  <p className="py-8 text-center text-sm text-[#475569]">
                    Complete a shift check-out to record your first simulated INR payout.
                  </p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                          <th className="py-2.5 pr-4 font-bold uppercase">Shift</th>
                          <th className="py-2.5 pr-4 font-bold uppercase">Recorded</th>
                          <th className="py-2.5 pr-4 font-bold uppercase">Base Pay</th>
                          <th className="py-2.5 pr-4 font-bold uppercase">Extra Hours</th>
                          <th className="py-2.5 font-bold uppercase">Total (INR)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {earningsHistory.map((rec) => (
                          <tr key={rec.id}>
                            <td className="py-3 pr-4 font-bold text-[#0B1221]">
                              {rec.booking.shift.title}
                              <span className="block font-normal text-[#64748B]">
                                {rec.booking.shift.area}
                              </span>
                            </td>
                            <td className="py-3 pr-4 text-[#475569]">
                              {formatDateTime(rec.recordedAt)}
                            </td>
                            <td className="tabular-nums py-3 pr-4 font-semibold text-[#0B1221]">
                              {formatInr(rec.baseAmount)}
                            </td>
                            <td className="tabular-nums py-3 pr-4 font-semibold text-[#1D8CF8]">
                              {formatInr(rec.extraAmount)}
                            </td>
                            <td className="tabular-nums py-3 font-extrabold text-emerald-700">
                              {formatInr(rec.totalAmount)}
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
        </div>
      )}
    </DashboardShell>
  );
}
