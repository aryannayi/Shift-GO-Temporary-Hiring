"use client";

import React, { Suspense, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Check,
  Loader2,
  UserRound,
} from "lucide-react";

const WORKER_SKILL_OPTIONS = [
  "Retail Billing",
  "Event Staff",
  "Warehouse Ops",
  "Barista & Cafe",
  "Delivery Support",
  "Kitchen Helper",
  "Data Entry",
];

type RegisterRole = "BUSINESS" | "WORKER";

function RegisterContent() {
  const searchParams = useSearchParams();
  const initialRoleParam = searchParams.get("role")?.toUpperCase();
  const initialRole: RegisterRole =
    initialRoleParam === "BUSINESS" ? "BUSINESS" : "WORKER";

  const [role, setRole] = useState<RegisterRole>(initialRole);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  // Common fields
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Business fields
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState("Retail / Cafe");
  const [area, setArea] = useState("Navrangpura");
  const [address, setAddress] = useState("");
  const [gstOrRegNumber, setGstOrRegNumber] = useState("");

  // Worker fields
  const [preferredArea, setPreferredArea] = useState("Navrangpura");
  const [bio, setBio] = useState("");
  const [skills, setSkills] = useState<string[]>(["Retail Billing"]);

  function toggleSkill(skill: string) {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setFieldErrors({});

    const payload =
      role === "BUSINESS"
        ? {
            role: "BUSINESS",
            name,
            phone,
            email,
            password,
            businessName,
            businessType,
            area,
            address,
            city: "Ahmedabad",
            ...(gstOrRegNumber.trim() ? { gstOrRegNumber: gstOrRegNumber.trim() } : {}),
          }
        : {
            role: "WORKER",
            name,
            phone,
            email,
            password,
            preferredArea,
            bio: bio.trim() || undefined,
            skills,
            city: "Ahmedabad",
          };

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Registration failed. Please check your details.");
        if (data.details) {
          setFieldErrors(data.details);
        }
        return;
      }

      window.location.assign(role === "BUSINESS" ? "/business" : "/worker");
    } catch {
      setError("Network error while creating account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="hero-sky-wash flex min-h-screen flex-col justify-center px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-2xl">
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
            <h1 className="text-2xl font-extrabold text-[#0B1221] sm:text-3xl">
              Create your ShiftGo account
            </h1>
            <p className="mt-1.5 text-sm text-[#475569]">
              Choose your role to get started in Ahmedabad
            </p>
          </div>

          {/* Role Switcher Tabs */}
          <div className="mt-6 grid grid-cols-2 gap-2 rounded-2xl bg-[#F1F5F9] p-1.5">
            <button
              type="button"
              onClick={() => {
                setRole("BUSINESS");
                setError(null);
                setFieldErrors({});
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all ${
                role === "BUSINESS"
                  ? "bg-white text-[#0B1221] shadow-sm"
                  : "text-[#475569] hover:text-[#0B1221]"
              }`}
            >
              <Briefcase className="h-4 w-4 text-[#1D8CF8]" />
              I&apos;m a Business
            </button>
            <button
              type="button"
              onClick={() => {
                setRole("WORKER");
                setError(null);
                setFieldErrors({});
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all ${
                role === "WORKER"
                  ? "bg-white text-[#0B1221] shadow-sm"
                  : "text-[#475569] hover:text-[#0B1221]"
              }`}
            >
              <UserRound className="h-4 w-4 text-[#1D8CF8]" />
              I&apos;m a Worker
            </button>
          </div>

          {error && (
            <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p>{error}</p>
                {Object.keys(fieldErrors).length > 0 && (
                  <ul className="mt-1 list-disc pl-4">
                    {Object.entries(fieldErrors).map(([field, msgs]) => (
                      <li key={field}>
                        <span className="font-bold">{field}:</span> {msgs.join(", ")}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Rohan Shah"
                  className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                  Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                />
              </div>
            </div>

            {role === "BUSINESS" ? (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                      Business Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="Brew & Bean Cafe"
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
                      placeholder="Cafe, Retail, Warehouse..."
                      className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                      Area *
                    </label>
                    <input
                      type="text"
                      required
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder="Navrangpura, Law Garden, SG Highway"
                      className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                      GST / Reg Number (Optional)
                    </label>
                    <input
                      type="text"
                      value={gstOrRegNumber}
                      onChange={(e) => setGstOrRegNumber(e.target.value)}
                      placeholder="24AABCB1234F1Z5"
                      className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Full Street Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="14 CG Road, Near Municipal Market, Ahmedabad"
                    className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Preferred Area
                  </label>
                  <input
                    type="text"
                    value={preferredArea}
                    onChange={(e) => setPreferredArea(e.target.value)}
                    placeholder="Navrangpura, Satellite, Vastrapur..."
                    className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Select Your Skills
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {WORKER_SKILL_OPTIONS.map((skill) => {
                      const active = skills.includes(skill);
                      return (
                        <button
                          key={skill}
                          type="button"
                          onClick={() => toggleSkill(skill)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                            active
                              ? "border-[#1D8CF8] bg-[#EEF7FF] text-[#0369A1]"
                              : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]"
                          }`}
                        >
                          {active && <Check className="h-3.5 w-3.5 text-[#1D8CF8]" />}
                          {skill}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Short Bio (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Briefly describe your shift experience and availability..."
                    className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D8CF8]"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F172A] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1E293B] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating account...
                </>
              ) : (
                <>
                  {role === "BUSINESS"
                    ? "Create Business Account"
                    : "Create Worker Account"}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#475569]">
            Already have an account?{" "}
            <Link href="/login" className="font-bold text-[#1D8CF8] hover:underline">
              Sign in here
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="hero-sky-wash flex min-h-screen items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#1D8CF8]" />
        </div>
      }
    >
      <RegisterContent />
    </Suspense>
  );
}
