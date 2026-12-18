"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Save, ShieldCheck } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Input, Textarea } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { RestrictionBanner } from "@/components/features/RestrictionBanner";
import {
  getOrCreateUserKeyPair,
  isWebCryptoAvailable,
} from "@/lib/crypto/e2ee";
import { ROLE_LABELS, formatDate } from "@/lib/utils";
import type { Profile } from "@/types/database";

export function ProfileEditor({ initialProfile }: { initialProfile: Profile }) {
  const { toast } = useToast();
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [fullName, setFullName] = useState(initialProfile.full_name);
  const [institution, setInstitution] = useState(initialProfile.institution ?? "");
  const [department, setDepartment] = useState(initialProfile.department ?? "");
  const [studentId, setStudentId] = useState(initialProfile.student_id ?? "");
  const [phone, setPhone] = useState(initialProfile.phone ?? "");
  const [bio, setBio] = useState(initialProfile.bio ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function syncE2eeKey() {
      if (!isWebCryptoAvailable() || profile.e2ee_public_key) return;
      const pair = await getOrCreateUserKeyPair(profile.id);
      const serialized = JSON.stringify(pair.publicKeyJwk);
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: profile.full_name,
          e2ee_public_key: serialized,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { profile: Profile };
        setProfile(data.profile);
      }
    }
    void syncE2eeKey();
  }, [profile.id, profile.e2ee_public_key, profile.full_name]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          institution: institution || null,
          department: department || null,
          student_id: studentId || null,
          phone: phone || null,
          bio: bio || null,
        }),
      });
      const data = (await res.json()) as { profile?: Profile; error?: string };
      if (!res.ok || !data.profile) {
        toast({ type: "error", title: data.error ?? "Update failed" });
        return;
      }
      setProfile(data.profile);
      toast({ type: "success", title: "Profile updated securely" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <RestrictionBanner profile={profile} />

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-1">
          <div className="flex flex-col items-start gap-3">
            <Badge variant="purple">{ROLE_LABELS[profile.role] ?? profile.role}</Badge>
            <h1 className="text-xl font-bold text-foreground">{profile.full_name}</h1>
            <p className="text-xs text-muted">{profile.email}</p>

            <div className="mt-2 flex flex-wrap gap-2">
              {profile.is_verified ? (
                <Badge variant="green">
                  <CheckCircle2 className="h-3 w-3" /> Verified Account
                </Badge>
              ) : (
                <Badge variant="amber">Pending Admin Verification</Badge>
              )}
              <Badge variant={profile.restriction_status === "active" ? "blue" : "red"}>
                {profile.restriction_status.replace(/_/g, " ")}
              </Badge>
            </div>

            <div className="mt-4 w-full space-y-2 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-muted">Member since</span>
                <span className="font-medium">{formatDate(profile.created_at)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted">Warnings</span>
                <span className="font-medium">{profile.warning_count}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted">E2EE Key</span>
                <span className="inline-flex items-center gap-1 font-medium text-emerald-600">
                  <KeyRound className="h-3 w-3" />
                  {profile.e2ee_public_key ? "Active (P-256)" : "Initializing"}
                </span>
              </div>
            </div>
          </div>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-brand-600" />
              Edit Profile Information
            </CardTitle>
            <CardDescription>
              Role, verification status, and moderation flags are protected at the database trigger &amp; RLS layer.
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <Input
              label="Full Name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Institution / Organization"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
              />
              <Input
                label="Department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Student / Faculty ID"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
              />
              <Input
                label="Contact Phone (Optional)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <Textarea
              label="Short Bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share your academic focus or donation goals..."
            />

            <div className="flex justify-end">
              <Button type="submit" isLoading={saving} leftIcon={<Save className="h-4 w-4" />}>
                Save Profile
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
