"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  GraduationCap,
  HeartHandshake,
  KeyRound,
  MailCheck,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import type { UserRole } from "@/types/database";

interface AuthPortalProps {
  portalRole: UserRole;
  isDemoMode: boolean;
}

const ROLE_META: Record<
  UserRole,
  {
    title: string;
    subtitle: string;
    badge: string;
    demoEmail: string;
    demoPass: string;
    icon: React.ReactNode;
    allowSignup: boolean;
  }
> = {
  student: {
    title: "Student Portal",
    subtitle:
      "Request free semester lending or donated laptops, track return deadlines, and chat securely.",
    badge: "Student Access",
    demoEmail: "student@devicebridge.edu",
    demoPass: "DemoPass123!",
    icon: <GraduationCap className="h-6 w-6 text-brand-600" />,
    allowSignup: true,
  },
  donor: {
    title: "Donor & IT Partner Portal",
    subtitle:
      "List unused personal or corporate laptops for lending or permanent donation to verified students.",
    badge: "Donor / CSR",
    demoEmail: "donor@devicebridge.edu",
    demoPass: "DemoPass123!",
    icon: <HeartHandshake className="h-6 w-6 text-accent-600" />,
    allowSignup: true,
  },
  faculty_senior: {
    title: "Faculty & Senior Portal",
    subtitle:
      "Support juniors and department labs by lending unused laptops with clear semester tracking.",
    badge: "Faculty / Senior",
    demoEmail: "faculty@devicebridge.edu",
    demoPass: "DemoPass123!",
    icon: <UserCheck className="h-6 w-6 text-indigo-600" />,
    allowSignup: true,
  },
  admin: {
    title: "Administrator Portal",
    subtitle:
      "Governance console for user verification, AI moderation review, appeals, and compliance.",
    badge: "Restricted Admin Access",
    demoEmail: "admin@devicebridge.edu",
    demoPass: "AdminPass123!",
    icon: <ShieldAlert className="h-6 w-6 text-rose-600" />,
    allowSignup: false,
  },
};

export function AuthPortal({ portalRole, isDemoMode }: AuthPortalProps) {
  const meta = ROLE_META[portalRole];
  const router = useRouter();
  const { toast } = useToast();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifyNotice, setVerifyNotice] = useState(false);

  // Login fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Registration fields
  const [fullName, setFullName] = useState("");
  const [institution, setInstitution] = useState("");
  const [department, setDepartment] = useState("");
  const [studentId, setStudentId] = useState("");

  const redirectByRole = (role: UserRole) => {
    if (role === "admin") return "/admin";
    if (role === "donor" || role === "faculty_senior") return "/dashboard/donor";
    return "/dashboard/student";
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, expectedRole: portalRole }),
      });
      const data = (await res.json()) as {
        error?: string;
        profile?: { role: UserRole; full_name: string };
      };
      if (!res.ok || !data.profile) {
        setErrorMsg(data.error ?? "Authentication failed.");
        return;
      }

      toast({
        type: "success",
        title: `Welcome back, ${data.profile.full_name}`,
      });
      router.push(redirectByRole(data.profile.role));
      router.refresh();
    } catch {
      setErrorMsg("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meta.allowSignup) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          role: portalRole,
          institution,
          department,
          studentId,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        requiresEmailVerification?: boolean;
      };

      if (!res.ok) {
        setErrorMsg(data.error ?? "Registration failed.");
        return;
      }

      if (data.requiresEmailVerification) {
        setVerifyNotice(true);
        toast({
          type: "info",
          title: "Verification email sent",
          description: "Check your inbox and click the confirmation link.",
        });
      } else {
        toast({
          type: "success",
          title: "Account created!",
          description: "Redirecting to your dashboard...",
        });
        router.push(redirectByRole(portalRole));
        router.refresh();
      }
    } catch {
      setErrorMsg("Network error while registering.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-center gap-2 text-xs">
        <Link href="/auth/student">
          <Badge variant={portalRole === "student" ? "blue" : "outline"}>
            Student
          </Badge>
        </Link>
        <Link href="/auth/donor">
          <Badge variant={portalRole === "donor" ? "purple" : "outline"}>
            Donor
          </Badge>
        </Link>
        <Link href="/auth/faculty">
          <Badge variant={portalRole === "faculty_senior" ? "blue" : "outline"}>
            Faculty / Senior
          </Badge>
        </Link>
        <Link href="/auth/admin">
          <Badge variant={portalRole === "admin" ? "red" : "outline"}>
            Admin
          </Badge>
        </Link>
      </div>

      <Card className="p-6 sm:p-8">
        <div className="mb-6 flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface-elevated">
            {meta.icon}
          </div>
          <div>
            <Badge variant={portalRole === "admin" ? "red" : "purple"}>
              {meta.badge}
            </Badge>
            <h1 className="mt-1.5 text-2xl font-bold text-foreground">
              {meta.title}
            </h1>
            <p className="mt-1 text-sm text-muted">{meta.subtitle}</p>
          </div>
        </div>

        {meta.allowSignup && (
          <div className="mb-6 grid grid-cols-2 rounded-xl bg-surface-elevated p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMsg(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === "login"
                  ? "bg-surface text-foreground shadow-sm"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setErrorMsg(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === "register"
                  ? "bg-surface text-foreground shadow-sm"
                  : "text-muted hover:text-foreground"
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {!meta.allowSignup && (
          <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
            Admin accounts cannot be self-assigned during signup. Provision the first admin via the SQL seed / migration guide in <code className="font-mono">README.md</code>.
          </div>
        )}

        {verifyNotice ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center dark:border-emerald-800 dark:bg-emerald-950/40">
            <MailCheck className="mx-auto h-10 w-10 text-emerald-600" />
            <h2 className="mt-3 text-base font-bold text-foreground">
              Verify Your Email Address
            </h2>
            <p className="mt-1 text-sm text-muted">
              We sent a confirmation link to <strong>{email}</strong>. Click it to activate your account and sign in.
            </p>
          </div>
        ) : mode === "login" ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={meta.demoEmail}
            />
            <Input
              label="Password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
            />
            {errorMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            <Button
              type="submit"
              className="w-full"
              size="lg"
              isLoading={loading}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Sign In as {meta.title.replace(" Portal", "")}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4">
            <Input
              label="Full Name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Priya Nair"
            />
            <Input
              label="Email Address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
            />
            <Input
              label="Password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hint="Minimum 8 characters, at least 1 uppercase letter and 1 number."
              placeholder="Create a strong password"
            />
            <Input
              label={
                portalRole === "donor"
                  ? "Organization / Alumni Affiliation"
                  : "College / University Name"
              }
              required
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="e.g. Institute of Engineering & Technology"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. CSE / AIDS"
              />
              {portalRole === "student" && (
                <Input
                  label="Student Roll / ID"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="e.g. CSE-2025-108"
                />
              )}
            </div>

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <Button
              type="submit"
              className="w-full"
              variant="purple"
              size="lg"
              isLoading={loading}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Create Verified Account
            </Button>
          </form>
        )}

        {isDemoMode && (
          <div className="mt-6 rounded-xl border border-brand-200 bg-brand-50/60 p-3.5 text-xs dark:border-brand-900 dark:bg-brand-950/40">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-semibold text-brand-800 dark:text-brand-300">
                <KeyRound className="h-3.5 w-3.5" /> Demo Account Quick-Fill
              </span>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setEmail(meta.demoEmail);
                  setPassword(meta.demoPass);
                }}
                className="rounded-lg bg-brand-600 px-2.5 py-1 font-semibold text-white hover:bg-brand-700"
              >
                Fill Credentials
              </button>
            </div>
            <p className="mt-1.5 font-mono text-[11px] text-muted">
              {meta.demoEmail} / {meta.demoPass}
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
