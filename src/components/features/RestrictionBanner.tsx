import React from "react";
import Link from "next/link";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import type { Profile } from "@/types/database";
import { formatDateTime } from "@/lib/utils";

export function RestrictionBanner({ profile }: { profile: Profile }) {
  if (profile.restriction_status === "active") return null;

  const isWarning = profile.restriction_status === "warned";

  return (
    <div
      className={`mb-6 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
        isWarning
          ? "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100"
          : "border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-100"
      }`}
    >
      <div className="flex items-start gap-3">
        {isWarning ? (
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        ) : (
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
        )}
        <div className="text-sm">
          <p className="font-semibold">
            Account Status:{" "}
            <span className="uppercase">{profile.restriction_status.replace(/_/g, " ")}</span>
          </p>
          <p className="mt-0.5 opacity-90">
            {profile.restriction_reason ??
              "A recent submission triggered automated or administrator safety enforcement."}
            {profile.restricted_until &&
              ` Restriction expires: ${formatDateTime(profile.restricted_until)}.`}
          </p>
        </div>
      </div>
      <Link
        href="/restrictions"
        className="shrink-0 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900"
      >
        Review Rules &amp; Appeal
      </Link>
    </div>
  );
}
