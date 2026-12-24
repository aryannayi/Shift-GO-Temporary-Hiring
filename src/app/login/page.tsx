"use client";

import React, { Suspense, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { AlertCircle, ArrowRight, KeyRound, Loader2 } from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Admin", identifier: "admin@shiftgo.in", password: "Password123!" },
  { label: "Business", identifier: "brewbean@shiftgo.in", password: "Password123!" },
  { label: "Worker", identifier: "kabir@shiftgo.in", password: "Password123!" },
];

function LoginContent() {
  const searchParams = useSearchParams();
  const suspendedError = searchParams.get("error") === "suspended";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    suspendedError ? "Your account has been suspended. Please contact support." : null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Invalid credentials. Please try again.");
        return;
      }

      const role = data.user?.role;
      const targetPath =
        role === "ADMIN" ? "/admin" : role === "BUSINESS" ? "/business" : "/worker";
      window.location.assign(targetPath);
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoIdentifier: string, demoPassword: string) {
    setIdentifier(demoIdentifier);
    setPassword(demoPassword);
    setError(null);
  }

  return (
    <div className="hero-sky-wash flex min-h-screen flex-col justify-center px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <Image
              src="/logo.png"
              alt="ShiftGo logo"
              width={40}
              height={40}
              className="rounded-xl shadow-sm"
              priority
            />
            <span className="text-xl font-extrabold tracking-tight text-[#0B1221]">
              Shift<span className="text-[#1D8CF8]">Go</span>
            </span>
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-[0_18px_50px_rgb(15,23,42,0.08)] sm:p-8"
        >
          <div className="text-center">
            <h1 className="text-2xl font-extrabold text-[#0B1221]">Welcome back</h1>
            <p className="mt-1.5 text-sm text-[#475569]">
              Sign in with your phone number or email
            </p>
          </div>

          {/* 1-Click Demo Credentials */}
          <div className="mt-5 rounded-2xl border border-[#BAE6FD] bg-[#EEF7FF]/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0369A1]">
              <KeyRound className="h-3.5 w-3.5" />
              Quick Demo Credentials (after seeding)
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {DEMO_ACCOUNTS.map((demo) => (
                <button
                  key={demo.label}
                  type="button"
                  onClick={() => fillDemo(demo.identifier, demo.password)}
                  className="rounded-full border border-[#BAE6FD] bg-white px-3 py-1 text-xs font-semibold text-[#0B1221] transition-colors hover:border-[#1D8CF8] hover:text-[#1D8CF8]"
                >
                  {demo.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="identifier"
                className="block text-xs font-bold uppercase tracking-wider text-[#475569]"
              >
                Phone or Email
              </label>
              <input
                id="identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="e.g. brewbean@shiftgo.in or 9000000101"
                className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0B1221] outline-none transition-colors focus:border-[#1D8CF8]"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-bold uppercase tracking-wider text-[#475569]"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0B1221] outline-none transition-colors focus:border-[#1D8CF8]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F172A] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1E293B] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#475569]">
            New to ShiftGo?{" "}
            <Link href="/register" className="font-bold text-[#1D8CF8] hover:underline">
              Create an account
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="hero-sky-wash flex min-h-screen items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#1D8CF8]" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
