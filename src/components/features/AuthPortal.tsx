"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  GraduationCap,
  HeartHandshake,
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
    demoEmail: "student@college.edu",
    demoPass: "",
    icon: <GraduationCap className="h-6 w-6 text-brand-600" />,
    allowSignup: true,
  },
  donor: {
    title: "Donor & IT Partner Portal",
    subtitle:
      "List unused personal or corporate laptops for lending or permanent donation to verified students.",
    badge: "Donor / CSR",
    demoEmail: "donor@company.com",
    demoPass: "",
    icon: <HeartHandshake className="h-6 w-6 text-accent-600" />,
    allowSignup: true,
  },
  faculty_senior: {
    title: "Faculty & Senior Portal",
    subtitle:
      "Support juniors and department labs by lending unused laptops with clear semester tracking.",
    badge: "Faculty / Senior",
    demoEmail: "faculty@college.edu",
    demoPass: "",
    icon: <UserCheck className="h-6 w-6 text-indigo-600" />,
    allowSignup: true,
  },
  admin: {
    title: "Administrator Portal",
    subtitle:
      "Governance console for user verification, AI moderation review, appeals, and compliance.",
    badge: "Restricted Admin Access",
    demoEmail: "admin@college.edu",
    demoPass: "",
    icon: <ShieldAlert className="h-6 w-6 text-rose-600" />,
    allowSignup: false,
  },
};

export function AuthPortal({ portalRole }: AuthPortalProps) {
  const meta = ROLE_META[portalRole];
  const router = useRouter();
  const { toast } = useToast();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifyNotice, setVerifyNotice] = useState(false);
  const [pendingApprovalNotice, setPendingApprovalNotice] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("pending") === "approval") {
      setPendingApprovalNotice(true);
    }
  }, []);

  // Login fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Registration fields
  const [fullName, setFullName] = useState("");
  const [institution, setInstitution] = useState("");
  const [department, setDepartment] = useState("");
  const [studentId, setStudentId] = useState("");
  const [idCardBase64, setIdCardBase64] = useState<string | null>(null);
  const [idCardMime, setIdCardMime] = useState<string | null>(null);
  const [idCardName, setIdCardName] = useState<string | null>(null);

  const requiresIdCard = portalRole === "faculty_senior" || portalRole === "student";
  const idCardLabel = portalRole === "faculty_senior" ? "Staff ID card" : "Student ID card";

  const handleIdCardFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setIdCardBase64(null);
      setIdCardMime(null);
      setIdCardName(null);
      return;
    }
    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowed.includes(file.type)) {
      setErrorMsg(`${idCardLabel} must be a JPG, PNG, WebP image or PDF.`);
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg(`${idCardLabel} file must be 5 MB or smaller.`);
      e.target.value = "";
      return;
    }
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      setIdCardBase64(String(reader.result));
      setIdCardMime(file.type);
      setIdCardName(file.name);
    };
    reader.readAsDataURL(file);
  };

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

    if (requiresIdCard && (!idCardBase64 || !idCardMime)) {
      setErrorMsg(`Please upload your ${idCardLabel} (JPG, PNG, WebP, or PDF) to create this account.`);
      setLoading(false);
      return;
    }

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
          staffIdCardBase64: portalRole === "faculty_senior" ? idCardBase64 : undefined,
          staffIdCardMime: portalRole === "faculty_senior" ? idCardMime : undefined,
          studentIdCardBase64: portalRole === "student" ? idCardBase64 : undefined,
          studentIdCardMime: portalRole === "student" ? idCardMime : undefined,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        requiresEmailVerification?: boolean;
        pendingAdminApproval?: boolean;
      };

      if (!res.ok) {
        setErrorMsg(data.error ?? "Registration failed.");
        return;
      }

      if (data.pendingAdminApproval) {
        setPendingApprovalNotice(true);
        setVerifyNotice(Boolean(data.requiresEmailVerification));
        toast({
          type: "info",
          title: "Pending admin approval",
          description: data.requiresEmailVerification
            ? "Verify your email and wait for an admin to approve your student account."
            : "Your student account is submitted. You can sign in once an admin approves it.",
        });
      } else if (data.requiresEmailVerification) {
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

        {pendingApprovalNotice ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center dark:border-amber-800 dark:bg-amber-950/40">
            <MailCheck className="mx-auto h-10 w-10 text-amber-600 dark:text-amber-400" />
            <h2 className="mt-3 text-base font-bold text-foreground">
              Waiting for Admin Approval
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              {verifyNotice && email ? (
                <>
                  We sent a confirmation link to <strong>{email}</strong>. After verifying your email, an administrator must approve your student account before you can sign in.
                </>
              ) : (
                <>
                  Your student account has been submitted and is pending administrator approval. You will be able to sign in once an admin approves your account.
                </>
              )}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => {
                setPendingApprovalNotice(false);
                setVerifyNotice(false);
                setMode("login");
              }}
            >
              Back to Sign In
            </Button>
          </div>
        ) : verifyNotice ? (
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
                placeholder="e.g. Computer Science"
              />
              {(portalRole === "student" || portalRole === "faculty_senior") && (
                <Input
                  label={portalRole === "faculty_senior" ? "Staff / Employee ID" : "Student Roll / ID"}
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder={portalRole === "faculty_senior" ? "e.g. FAC-2025-014" : "e.g. STU-2025-108"}
                />
              )}
            </div>

            {requiresIdCard && (
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-foreground">
                  {portalRole === "faculty_senior"
                    ? "Staff ID Card (Required)"
                    : "Student ID Card (Required)"}
                </label>
                <input
                  type="file"
                  required
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleIdCardFile}
                  className="block w-full rounded-xl border border-slate-300 bg-surface px-3 py-2 text-xs text-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-brand-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-brand-700 dark:border-slate-700"
                />
                <p className="text-xs text-muted">
                  {idCardName
                    ? `Selected: ${idCardName}`
                    : "Upload JPG, PNG, WebP, or PDF (max 5 MB). Stored privately and visible only to admins."}
                </p>
              </div>
            )}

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

      </Card>
    </div>
  );
}
