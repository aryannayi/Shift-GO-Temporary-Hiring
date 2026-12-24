"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Clock,
  Database,
  FileCheck2,
  Lock,
  Menu,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Zap,
} from "lucide-react";

interface MeUser {
  id: string;
  name: string;
  role: "WORKER" | "BUSINESS" | "ADMIN";
}

interface SeedResponse {
  alreadySeeded?: boolean;
  seeded: boolean;
  message: string;
  credentials?: {
    password: string;
    admin: string;
    businesses: string[];
    workers: string[];
  };
}

const COMPARISON_ROWS = [
  {
    feature: "Zero Double-Booking Atomic Locks",
    manual: "Manual spreadsheets & risky WhatsApp confirmations",
    shiftgo: "PostgreSQL row-level locks prevent overlapping shifts",
  },
  {
    feature: "Emergency Rescue Outreach",
    manual: "Frantic phone calls 30 mins before shift start",
    shiftgo: "Auto-triggers 15-min urgent offers to nearby workers",
  },
  {
    feature: "OTP Attendance Verification",
    manual: "Paper registers & disputed arrival times",
    shiftgo: "6-digit check-in OTP + timestamped check-out",
  },
  {
    feature: "Explainable AI Drafting & Match",
    manual: "Blank job forms & guesswork shortlisting",
    shiftgo: "Human-approved Gemini drafts + 0–100 skill match scores",
  },
  {
    feature: "Immutable Audit Trail",
    manual: "No accountability when cancellations happen",
    shiftgo: "Every offer, lock, OTP & verification logged in AuditLog",
  },
];

function getDashboardHref(role: MeUser["role"]): string {
  if (role === "ADMIN") return "/admin";
  if (role === "BUSINESS") return "/business";
  return "/worker";
}

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function LandingPage() {
  const [user, setUser] = useState<MeUser | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live countdown for the floating Rescue card (starts at 14m 52s)
  const [rescueSeconds, setRescueSeconds] = useState(14 * 60 + 52);

  // Interactive AI approval toggle in Feature Card 1
  const [aiDraftApproved, setAiDraftApproved] = useState(true);

  // Estimator state
  const [workersNeeded, setWorkersNeeded] = useState(3);
  const [durationHours, setDurationHours] = useState(6);
  const [hourlyRate, setHourlyRate] = useState(220);

  // Seed demo workspace state
  const [seeding, setSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState<SeedResponse | null>(null);
  const [seedError, setSeedError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.user) {
          setUser(data.user);
        }
      })
      .catch(() => {
        // Unauthenticated visitor
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setRescueSeconds((prev) => (prev <= 1 ? 15 * 60 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const rescueMins = String(Math.floor(rescueSeconds / 60)).padStart(2, "0");
  const rescueSecs = String(rescueSeconds % 60).padStart(2, "0");

  const perWorkerPayout = durationHours * hourlyRate;
  const totalShiftPayout = workersNeeded * perWorkerPayout;
  const estimatedFillMinutes = Math.max(
    6,
    Math.round(28 - (hourlyRate - 150) / 30 + workersNeeded * 1.1)
  );

  async function handleSeedDemo() {
    setSeeding(true);
    setSeedError(null);
    try {
      const res = await fetch("/api/dev/seed", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setSeedError(data.error ?? "Failed to seed demo workspace.");
      } else {
        setSeedResult(data);
      }
    } catch {
      setSeedError("Network error while seeding demo workspace.");
    } finally {
      setSeeding(false);
    }
  }

  const navLinks = [
    { label: "How it Works", href: "#how-it-works" },
    { label: "Features", href: "#features" },
    { label: "Earnings Estimator", href: "#estimator" },
    { label: "Comparison", href: "#comparison" },
  ];

  const primaryCtaHref = user ? getDashboardHref(user.role) : "/register";
  const primaryCtaLabel = user ? "Open Dashboard" : "Get Started";

  return (
    <div className="min-h-screen bg-white text-[#0B1221]">
      {/* Sticky Glass Pill Navbar */}
      <header className="sticky top-0 z-50 px-4 pt-4 sm:px-6">
        <nav className="mx-auto flex max-w-6xl items-center justify-between rounded-full border border-[#E2E8F0]/90 bg-white/85 px-4 py-2.5 shadow-[0_8px_30px_rgb(15,23,42,0.06)] backdrop-blur-md sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/logo.png"
              alt="ShiftGo logo"
              width={34}
              height={34}
              className="rounded-xl shadow-sm"
              priority
            />
            <span className="text-lg font-extrabold tracking-tight text-[#0B1221]">
              Shift<span className="text-[#1D8CF8]">Go</span>
            </span>
          </Link>

          <div className="hidden items-center gap-7 md:flex">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-[#475569] transition-colors hover:text-[#0B1221]"
              >
                {item.label}
              </a>
            ))}
          </div>

          <div className="hidden items-center gap-3 md:flex">
            {!user && (
              <Link
                href="/login"
                className="rounded-full px-4 py-2 text-sm font-semibold text-[#475569] transition-colors hover:text-[#0B1221]"
              >
                Sign In
              </Link>
            )}
            <Link
              href={primaryCtaHref}
              className="inline-flex items-center gap-2 rounded-full bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1E293B]"
            >
              {primaryCtaLabel}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0B1221] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </nav>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
              className="mx-auto mt-2 max-w-6xl rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-xl md:hidden"
            >
              <div className="flex flex-col gap-3">
                {navLinks.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-xl px-3 py-2 text-sm font-semibold text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0B1221]"
                  >
                    {item.label}
                  </a>
                ))}
                <div className="mt-2 flex flex-col gap-2 border-t border-[#E2E8F0] pt-3">
                  {!user && (
                    <Link
                      href="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="rounded-full border border-[#E2E8F0] px-4 py-2.5 text-center text-sm font-semibold text-[#0B1221]"
                    >
                      Sign In
                    </Link>
                  )}
                  <Link
                    href={primaryCtaHref}
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-full bg-[#0F172A] px-4 py-2.5 text-center text-sm font-semibold text-white"
                  >
                    {primaryCtaLabel}
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Atmospheric Sky-Blue Hero Section */}
      <section className="hero-sky-wash relative overflow-hidden px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:pb-28">
        <div className="mx-auto max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mx-auto max-w-3xl text-center"
          >
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#BAE6FD] bg-white/85 px-4 py-1.5 text-xs font-semibold text-[#0369A1] shadow-sm backdrop-blur-sm sm:text-sm">
              <Sparkles className="h-3.5 w-3.5 text-[#1D8CF8]" />
              AI-Assisted Temporary Workforce Platform
            </div>

            <h1 className="text-4xl font-extrabold leading-[1.08] text-[#0B1221] sm:text-5xl lg:text-6xl">
              Fill Urgent Shifts in{" "}
              <span className="inline-flex items-center gap-1.5 text-[#1D8CF8]">
                Minutes
                <Zap className="inline h-8 w-8 fill-[#1D8CF8]/15 text-[#1D8CF8] sm:h-10 sm:w-10" />
              </span>
              , Not Endless Phone Calls
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#475569] sm:text-lg">
              ShiftGo pairs hyper-local shift discovery with atomic zero-double-booking locks,
              15-minute emergency rescue outreach, OTP attendance, and human-approved Gemini AI
              drafting.
            </p>

            {/* Dual Pill CTAs */}
            <div className="mt-9 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
              <Link
                href="/register?role=BUSINESS"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F172A] px-7 py-3.5 text-sm font-semibold text-white shadow-md transition-all hover:bg-[#1E293B] sm:w-auto"
              >
                Hire Temp Staff
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/register?role=WORKER"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#CBD5E1] bg-white px-7 py-3.5 text-sm font-semibold text-[#0B1221] shadow-sm transition-all hover:border-[#1D8CF8] hover:text-[#1D8CF8] sm:w-auto"
              >
                Find Shifts Near You
              </Link>
            </div>

            {/* Load Demo Workspace Quick-Action */}
            <div className="mt-6 flex flex-col items-center">
              <button
                type="button"
                onClick={handleSeedDemo}
                disabled={seeding}
                className="inline-flex items-center gap-2 rounded-full border border-[#BAE6FD] bg-white/80 px-4 py-1.5 text-xs font-semibold text-[#0369A1] transition-colors hover:bg-white disabled:opacity-60"
              >
                <Database className="h-3.5 w-3.5" />
                {seeding ? "Seeding Ahmedabad Demo Workspace..." : "Load Demo Workspace"}
              </button>

              {seedError && (
                <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700">
                  {seedError}
                </p>
              )}

              {seedResult && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-4 w-full max-w-xl rounded-2xl border border-[#BAE6FD] bg-white/95 p-4 text-left shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#0B1221]">{seedResult.message}</p>
                    <Link
                      href="/login"
                      className="text-xs font-bold text-[#1D8CF8] hover:underline"
                    >
                      Go to Sign In →
                    </Link>
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-1.5 text-[11px] text-[#475569] sm:grid-cols-3">
                    <div className="rounded-lg bg-[#F8FAFC] p-2">
                      <span className="font-bold text-[#0B1221]">Admin:</span>{" "}
                      admin@shiftgo.in
                    </div>
                    <div className="rounded-lg bg-[#F8FAFC] p-2">
                      <span className="font-bold text-[#0B1221]">Business:</span>{" "}
                      brewbean@shiftgo.in
                    </div>
                    <div className="rounded-lg bg-[#F8FAFC] p-2">
                      <span className="font-bold text-[#0B1221]">Worker:</span>{" "}
                      kabir@shiftgo.in
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#64748B]">
                    Demo password for all accounts:{" "}
                    <code className="rounded bg-[#EEF7FF] px-1.5 py-0.5 font-semibold text-[#0369A1]">
                      Password123!
                    </code>
                  </p>
                </motion.div>
              )}
            </div>
          </motion.div>

          {/* Two Floating Tilted Micro-Cards */}
          <div className="mt-14 grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-10">
            <motion.div
              animate={{ y: [0, -7, 0] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
              className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_18px_45px_rgb(15,23,42,0.07)] lg:-rotate-1"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EEF7FF] text-[#1D8CF8]">
                    <Lock className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#0B1221]">
                      Atomic Lock • 0 Double Bookings
                    </p>
                    <p className="text-xs text-[#475569]">
                      Row-level PostgreSQL lock on shift capacity
                    </p>
                  </div>
                </div>
                <span className="tabular-nums rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                  2 / 2 Filled
                </span>
              </div>
              <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                <div className="h-full w-full rounded-full bg-[#1D8CF8]" />
              </div>
            </motion.div>

            <motion.div
              animate={{ y: [0, 7, 0] }}
              transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
              className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_18px_45px_rgb(15,23,42,0.07)] lg:rotate-1"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#0B1221]">
                      Emergency Rescue • 15m Auto-Outreach
                    </p>
                    <p className="text-xs text-[#475569]">
                      Instant standby offers sent to 3 nearby workers
                    </p>
                  </div>
                </div>
                <span className="tabular-nums rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
                  {rescueMins}:{rescueSecs}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs text-[#475569]">
                <span>Navrangpura • ₹220/hr</span>
                <span className="font-semibold text-[#1D8CF8]">RESCUE_ACTIVE</span>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 3-Column Core Engine Showcase */}
      <section id="how-it-works" className="scroll-mt-24 px-4 py-16 sm:px-6 lg:py-24">
        <div id="features" className="mx-auto max-w-6xl scroll-mt-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-[#1D8CF8]">
              Core Workforce Engine
            </p>
            <h2 className="mt-2 text-3xl font-extrabold text-[#0B1221] sm:text-4xl">
              ShiftGo That Delivers Operational Speed
            </h2>
            <p className="mt-3 text-base text-[#475569]">
              Every step from shift creation to OTP check-out is backed by transactional database
              guarantees and human-in-the-loop AI.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {/* Card 1: AI-Drafted Shift Publishing */}
            <motion.div
              whileHover={{ y: -4 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-[0_12px_35px_rgb(15,23,42,0.05)]"
            >
              <div className="bg-[#EEF7FF] p-5">
                <div className="rounded-2xl border border-[#BAE6FD] bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D8CF8]">
                      <Sparkles className="h-3.5 w-3.5" />
                      Gemini 2.5 Flash Draft
                    </span>
                    <button
                      type="button"
                      onClick={() => setAiDraftApproved((v) => !v)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                        aiDraftApproved
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {aiDraftApproved ? "Human Approved ✓" : "Click to Approve"}
                    </button>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#475569]">
                    “Morning Barista needed at CG Road for 5 hrs. Handle espresso prep &amp; POS
                    billing.”
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {["Espresso Prep", "POS Billing"].map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-semibold text-[#0B1221]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="p-6">
                <h3 className="text-lg font-bold text-[#0B1221]">
                  AI-Drafted Shift Publishing
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                  Generate crisp descriptions and skill tags in seconds. Managers always review and
                  approve before any shift goes live.
                </p>
              </div>
            </motion.div>

            {/* Card 2: Concurrency-Safe Atomic Booking */}
            <motion.div
              whileHover={{ y: -4 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-[0_12px_35px_rgb(15,23,42,0.05)]"
            >
              <div className="bg-[#EEF7FF] p-5">
                <div className="rounded-2xl border border-[#BAE6FD] bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1221]">
                      <Lock className="h-3.5 w-3.5 text-[#1D8CF8]" />
                      SELECT ... FOR UPDATE
                    </span>
                    <span className="tabular-nums text-[11px] font-bold text-[#1D8CF8]">
                      0 Conflicts
                    </span>
                  </div>
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#475569]">Capacity Lock</span>
                      <span className="tabular-nums font-bold text-[#0B1221]">2 / 2 Slots</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#F1F5F9]">
                      <div className="h-full w-full rounded-full bg-[#2563EB]" />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                      <span>Time Overlap Check</span>
                      <span className="font-semibold text-emerald-600">Passed ✓</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-6">
                <h3 className="text-lg font-bold text-[#0B1221]">
                  Concurrency-Safe Atomic Booking
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                  Row-level database locks guarantee two workers never claim the last slot and no
                  worker gets double-booked.
                </p>
              </div>
            </motion.div>

            {/* Card 3: QR/OTP Attendance & Rescue */}
            <motion.div
              whileHover={{ y: -4 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-[0_12px_35px_rgb(15,23,42,0.05)]"
            >
              <div className="bg-[#EEF7FF] p-5">
                <div className="rounded-2xl border border-[#BAE6FD] bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1221]">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#1D8CF8]" />
                      Check-In OTP
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                      Verified
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-center rounded-xl bg-[#F8FAFC] py-2.5">
                    <span className="tabular-nums text-xl font-extrabold tracking-[0.22em] text-[#0B1221]">
                      482915
                    </span>
                  </div>
                  <p className="mt-2.5 text-center text-[11px] font-medium text-[#475569]">
                    Last-minute cancel? Triggers 15m Rescue Offers
                  </p>
                </div>
              </div>
              <div className="p-6">
                <h3 className="text-lg font-bold text-[#0B1221]">
                  QR/OTP Attendance &amp; Rescue
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                  Verify arrival on-site with a 6-digit OTP, propose mutually approved extra hours,
                  and auto-rescue cancellations.
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Interactive Shift Cost & Worker Earnings Estimator Widget */}
      <section id="estimator" className="scroll-mt-24 bg-[#F8FAFC] px-4 py-16 sm:px-6 lg:py-24">
        <div className="mx-auto max-w-6xl">
          <div className="grid grid-cols-1 items-center gap-8 rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-[0_18px_50px_rgb(15,23,42,0.06)] sm:p-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-bold uppercase tracking-widest text-[#1D8CF8]">
                Interactive Estimator
              </p>
              <h2 className="mt-2 text-2xl font-extrabold text-[#0B1221] sm:text-3xl">
                Shift Cost &amp; Worker Earnings Calculator
              </h2>
              <p className="mt-2 text-sm text-[#475569]">
                Adjust staffing count, duration, and hourly rate in INR to preview total payout and
                expected fill speed.
              </p>

              <div className="mt-8 space-y-6">
                {/* Workers Needed */}
                <div>
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span className="flex items-center gap-2 text-[#0B1221]">
                      <Users className="h-4 w-4 text-[#1D8CF8]" />
                      Workers Needed
                    </span>
                    <span className="tabular-nums rounded-full bg-[#EEF7FF] px-3 py-0.5 text-[#0369A1]">
                      {workersNeeded} {workersNeeded === 1 ? "worker" : "workers"}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={15}
                    step={1}
                    value={workersNeeded}
                    onChange={(e) => setWorkersNeeded(Number(e.target.value))}
                    className="mt-2.5 h-2 w-full cursor-pointer accent-[#1D8CF8]"
                  />
                </div>

                {/* Shift Duration */}
                <div>
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span className="flex items-center gap-2 text-[#0B1221]">
                      <Clock className="h-4 w-4 text-[#1D8CF8]" />
                      Shift Duration
                    </span>
                    <span className="tabular-nums rounded-full bg-[#EEF7FF] px-3 py-0.5 text-[#0369A1]">
                      {durationHours} hrs
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={12}
                    step={1}
                    value={durationHours}
                    onChange={(e) => setDurationHours(Number(e.target.value))}
                    className="mt-2.5 h-2 w-full cursor-pointer accent-[#1D8CF8]"
                  />
                </div>

                {/* Hourly Rate */}
                <div>
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span className="flex items-center gap-2 text-[#0B1221]">
                      <FileCheck2 className="h-4 w-4 text-[#1D8CF8]" />
                      Hourly Rate (INR)
                    </span>
                    <span className="tabular-nums rounded-full bg-[#EEF7FF] px-3 py-0.5 text-[#0369A1]">
                      ₹{hourlyRate}/hr
                    </span>
                  </div>
                  <input
                    type="range"
                    min={150}
                    max={600}
                    step={10}
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(Number(e.target.value))}
                    className="mt-2.5 h-2 w-full cursor-pointer accent-[#1D8CF8]"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-[#BAE6FD] bg-[#EEF7FF] p-6 sm:p-8 lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0369A1]">
                Live Payout Summary
              </p>
              <motion.div
                key={totalShiftPayout}
                initial={{ opacity: 0.6, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.2 }}
                className="tabular-nums mt-3 text-4xl font-extrabold text-[#0B1221] sm:text-5xl"
              >
                {formatInr(totalShiftPayout)}
              </motion.div>
              <p className="mt-1 text-xs font-medium text-[#475569]">
                Total Shift Payout ({workersNeeded} × {durationHours} hrs @ ₹{hourlyRate}/hr)
              </p>

              <div className="mt-6 space-y-3 border-t border-[#BAE6FD] pt-5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[#475569]">Per-Worker Earnings</span>
                  <span className="tabular-nums font-bold text-[#0B1221]">
                    {formatInr(perWorkerPayout)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#475569]">Estimated Fill Time</span>
                  <span className="tabular-nums font-bold text-[#1D8CF8]">
                    ~{estimatedFillMinutes} mins
                  </span>
                </div>
              </div>

              <Link
                href="/register?role=BUSINESS"
                className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F172A] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1E293B]"
              >
                Post This Shift
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Comparison Matrix */}
      <section id="comparison" className="scroll-mt-24 px-4 py-16 sm:px-6 lg:py-24">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-[#1D8CF8]">
              Why Teams Switch
            </p>
            <h2 className="mt-2 text-3xl font-extrabold text-[#0B1221] sm:text-4xl">
              Manual Hiring vs. ShiftGo
            </h2>
          </div>

          <div className="mt-12 overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-[0_14px_40px_rgb(15,23,42,0.05)]">
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="hidden bg-[#F8FAFC] p-5 text-xs font-bold uppercase tracking-wider text-[#475569] md:col-span-4 md:block">
                Operational Capability
              </div>
              <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] p-5 text-sm font-bold text-[#475569] md:col-span-4 md:border-b-0 md:border-l">
                Manual Phone / WhatsApp
              </div>
              <div className="bg-[#1D8CF8] p-5 text-sm font-bold text-white md:col-span-4">
                ShiftGo Platform
              </div>
            </div>

            {COMPARISON_ROWS.map((row) => (
              <div
                key={row.feature}
                className="grid grid-cols-1 border-t border-[#E2E8F0] md:grid-cols-12"
              >
                <div className="p-5 text-sm font-bold text-[#0B1221] md:col-span-4">
                  {row.feature}
                </div>
                <div className="flex items-start gap-2.5 border-t border-[#E2E8F0] p-5 text-sm text-[#475569] md:col-span-4 md:border-l md:border-t-0">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                    <X className="h-3.5 w-3.5" />
                  </span>
                  <span>{row.manual}</span>
                </div>
                <div className="flex items-start gap-2.5 bg-[#1D8CF8] p-5 text-sm font-medium text-white md:col-span-4">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[#1D8CF8]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span>{row.shiftgo}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bold Sky-Blue Footer Banner */}
      <footer className="px-4 pb-12 pt-4 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#1D8CF8] to-[#2563EB] px-6 py-12 text-center text-white shadow-xl sm:px-12 sm:py-16">
            <h2 className="text-3xl font-extrabold sm:text-4xl">
              Ready to Run Faster, Verified Shifts?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-sky-100 sm:text-base">
              Join verified Ahmedabad businesses and local workers using ShiftGo for reliable,
              conflict-free temporary staffing.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/register?role=BUSINESS"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F172A] px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E293B] sm:w-auto"
              >
                Hire Temp Staff
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/register?role=WORKER"
                className="inline-flex w-full items-center justify-center rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-[#0B1221] transition-colors hover:bg-sky-50 sm:w-auto"
              >
                Find Shifts Near You
              </Link>
            </div>
          </div>

          <div className="mt-10 select-none overflow-hidden text-center">
            <p className="text-6xl font-extrabold tracking-tighter text-[#EEF7FF] sm:text-8xl lg:text-9xl">
              SHIFTGO
            </p>
          </div>

          <div className="mt-6 flex flex-col items-center justify-between gap-4 border-t border-[#E2E8F0] pt-6 text-xs text-[#475569] sm:flex-row">
            <div className="flex items-center gap-2">
              <Image
                src="/logo.png"
                alt="ShiftGo"
                width={22}
                height={22}
                className="rounded-md"
              />
              <span className="font-semibold text-[#0B1221]">ShiftGo</span>
              <span>• Ahmedabad Local Shift Operations</span>
            </div>
            <div className="flex items-center gap-5">
              <a href="#how-it-works" className="hover:text-[#0B1221]">
                How it Works
              </a>
              <a href="#estimator" className="hover:text-[#0B1221]">
                Estimator
              </a>
              <Link href="/login" className="hover:text-[#0B1221]">
                Sign In
              </Link>
              <Link href="/register" className="hover:text-[#0B1221]">
                Register
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
