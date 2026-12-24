"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  LogOut,
  Menu,
  RefreshCw,
  X,
} from "lucide-react";

export interface DashboardTab {
  id: string;
  label: string;
  badge?: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface MeResponseUser {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  role: "BUSINESS" | "WORKER" | "ADMIN";
  status: string;
}

export interface FeedbackBanner {
  type: "success" | "error";
  message: string;
}

interface DashboardShellProps {
  roleLabel: "BUSINESS" | "WORKER" | "ADMIN";
  title: string;
  subtitle: string;
  tabs: DashboardTab[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  feedback?: FeedbackBanner | null;
  onDismissFeedback?: () => void;
  children: React.ReactNode;
}

export function formatInr(amount: number | string): string {
  const num = typeof amount === "string" ? Number(amount) : amount;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatDateTime(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export default function DashboardShell({
  roleLabel,
  title,
  subtitle,
  tabs,
  activeTab,
  onTabChange,
  onRefresh,
  refreshing = false,
  feedback,
  onDismissFeedback,
  children,
}: DashboardShellProps) {
  const [user, setUser] = useState<MeResponseUser | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [bellOpen, setBellOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!mounted || !data) return;
        setUser(data.user ?? null);
        setUnreadCount(data.unreadNotificationsCount ?? 0);
        setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      })
      .catch(() => {
        // Ignore transient network errors
      });
    return () => {
      mounted = false;
    };
  }, [refreshing]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/login");
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0B1221]">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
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
            <span className="rounded-full border border-[#BAE6FD] bg-[#EEF7FF] px-3 py-0.5 text-[11px] font-extrabold tracking-wider text-[#0369A1]">
              {roleLabel}
            </span>
          </div>

          {/* Desktop Right Controls */}
          <div className="hidden items-center gap-3 md:flex">
            {user && (
              <span className="text-xs font-semibold text-[#475569]">
                {user.name}
              </span>
            )}

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                aria-label="Refresh dashboard"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:border-[#1D8CF8] hover:text-[#1D8CF8] disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              </button>
            )}

            {/* Notification Bell Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((prev) => !prev)}
                aria-label="Notifications"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:border-[#1D8CF8] hover:text-[#1D8CF8]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="tabular-nums absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1D8CF8] px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {bellOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.98 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xl"
                  >
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
                      <span className="text-xs font-bold text-[#0B1221]">
                        Notifications ({notifications.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setBellOpen(false)}
                        className="text-[#64748B] hover:text-[#0B1221]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="max-h-80 divide-y divide-[#F1F5F9] overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="p-4 text-center text-xs text-[#64748B]">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <div key={n.id} className="p-3.5 hover:bg-[#F8FAFC]">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-bold text-[#0B1221]">
                                {n.title}
                              </p>
                              <span className="text-[10px] text-[#64748B]">
                                {formatDateTime(n.createdAt)}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                              {n.message}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              {loggingOut ? "Signing out..." : "Logout"}
            </button>
          </div>

          {/* Mobile Menu Trigger */}
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => setBellOpen((prev) => !prev)}
              aria-label="Notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#475569]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="tabular-nums absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1D8CF8] px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0B1221]"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Notifications Drawer */}
        <AnimatePresence>
          {bellOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="border-t border-[#E2E8F0] bg-white px-4 py-3 md:hidden"
            >
              <div className="flex items-center justify-between pb-2">
                <span className="text-xs font-bold text-[#0B1221]">
                  Recent Notifications
                </span>
                <button
                  type="button"
                  onClick={() => setBellOpen(false)}
                  className="text-xs font-semibold text-[#1D8CF8]"
                >
                  Close
                </button>
              </div>
              <div className="max-h-56 space-y-2 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5"
                    >
                      <p className="text-xs font-bold text-[#0B1221]">{n.title}</p>
                      <p className="mt-0.5 text-xs text-[#475569]">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile Nav Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="border-t border-[#E2E8F0] bg-white px-4 py-4 md:hidden"
            >
              {user && (
                <p className="mb-3 text-xs font-semibold text-[#475569]">
                  Signed in as <span className="text-[#0B1221]">{user.name}</span>
                </p>
              )}
              <div className="flex flex-col gap-1.5">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      onTabChange(tab.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold ${
                      activeTab === tab.id
                        ? "bg-[#EEF7FF] text-[#0369A1]"
                        : "text-[#475569] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span className="tabular-nums rounded-full bg-[#1D8CF8] px-2 py-0.5 text-[11px] font-bold text-white">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-2 border-t border-[#E2E8F0] pt-3">
                {onRefresh && (
                  <button
                    type="button"
                    onClick={() => {
                      onRefresh();
                      setMobileMenuOpen(false);
                    }}
                    className="flex-1 rounded-full border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#0B1221]"
                  >
                    Refresh
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex-1 rounded-full bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white"
                >
                  Logout
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-[#0B1221] sm:text-3xl">
              {title}
            </h1>
            <p className="mt-1 text-sm text-[#475569]">{subtitle}</p>
          </div>
        </div>

        {/* Feedback Toast/Banner */}
        <AnimatePresence>
          {feedback && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className={`mt-5 flex items-start justify-between gap-3 rounded-2xl border p-4 text-sm font-medium ${
                feedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-800"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {feedback.type === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                )}
                <span>{feedback.message}</span>
              </div>
              {onDismissFeedback && (
                <button
                  type="button"
                  onClick={onDismissFeedback}
                  className="shrink-0 opacity-70 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sub-navigation Tabs */}
        <div className="mt-6 flex gap-2 overflow-x-auto border-b border-[#E2E8F0] pb-3">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`relative inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-colors sm:text-sm ${
                  isActive
                    ? "text-white"
                    : "text-[#475569] hover:bg-white hover:text-[#0B1221]"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="dashboard-active-tab"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#0F172A]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span
                    className={`tabular-nums relative z-10 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                      isActive
                        ? "bg-[#1D8CF8] text-white"
                        : "bg-[#EEF7FF] text-[#0369A1]"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-6">{children}</div>
      </main>
    </div>
  );
}
