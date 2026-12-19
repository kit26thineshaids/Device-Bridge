"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Cpu,
  HardDrive,
  Laptop as LaptopIcon,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { CONDITION_LABELS } from "@/lib/utils";
import type { Laptop, Profile } from "@/types/database";

export function MarketplaceClient({
  initialLaptops,
  profile,
}: {
  initialLaptops: Laptop[];
  profile: Profile | null;
}) {
  const { toast } = useToast();
  const [laptops] = useState<Laptop[]>(initialLaptops);
  const [query, setQuery] = useState("");
  const [ram, setRam] = useState("all");
  const [processor, setProcessor] = useState("all");
  const [condition, setCondition] = useState("all");
  const [listingType, setListingType] = useState("all");

  // Quick request modal
  const [selectedLaptop, setSelectedLaptop] = useState<Laptop | null>(null);
  const [courseOrNeed, setCourseOrNeed] = useState("");
  const [purpose, setPurpose] = useState("");
  const [requestedDays, setRequestedDays] = useState("60");
  const [submitting, setSubmitting] = useState(false);

  // AI Recommender
  const [aiCourse, setAiCourse] = useState("");
  const [aiWorkload, setAiWorkload] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiRecs, setAiRecs] = useState<
    Array<{ laptopId: string; matchReason: string; score: number; laptop: Laptop }>
  >([]);

  const filtered = useMemo(() => {
    return laptops.filter((l) => {
      if (query) {
        const q = query.toLowerCase();
        const hay = `${l.title} ${l.brand} ${l.model} ${l.processor} ${l.description} ${l.location ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (ram !== "all" && l.ram_gb < Number(ram)) return false;
      if (
        processor !== "all" &&
        !l.processor.toLowerCase().includes(processor.toLowerCase())
      ) {
        return false;
      }
      if (condition !== "all" && l.condition !== condition) return false;
      if (listingType !== "all" && l.listing_type !== listingType) return false;
      return true;
    });
  }, [laptops, query, ram, processor, condition, listingType]);

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLaptop) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          laptop_id: selectedLaptop.id,
          course_or_need: courseOrNeed,
          purpose,
          requested_days:
            selectedLaptop.listing_type === "donation" ? 0 : Number(requestedDays),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({ type: "error", title: data.error ?? "Request failed" });
        return;
      }
      toast({
        type: "success",
        title: "Borrow request submitted!",
        description: "Track approval status in your Student Dashboard.",
      });
      setSelectedLaptop(null);
      setCourseOrNeed("");
      setPurpose("");
    } finally {
      setSubmitting(false);
    }
  };

  const runAiMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          course: aiCourse,
          workload: aiWorkload,
          preferType: listingType === "all" ? "any" : listingType,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        recommendations?: Array<{
          laptopId: string;
          matchReason: string;
          score: number;
          laptop: Laptop;
        }>;
      };
      if (!res.ok) {
        toast({ type: "error", title: data.error ?? "Could not generate recommendations" });
        return;
      }
      setAiRecs(data.recommendations ?? []);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <Badge variant="blue">Verified Campus &amp; Partner Inventory</Badge>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-foreground">
            Laptop Marketplace
          </h1>
          <p className="mt-1 text-sm text-muted">
            Zero-fee lending and permanent donations for verified college students.
          </p>
        </div>
        {profile?.role === "donor" || profile?.role === "faculty_senior" ? (
          <Link href="/dashboard/donor">
            <Button variant="purple">+ List a Laptop</Button>
          </Link>
        ) : null}
      </div>

      {/* AI Course Match Panel */}
      <Card className="mb-6 border-accent-200 bg-gradient-to-r from-brand-50/70 via-surface to-accent-50/70 p-5 dark:border-accent-800/70 dark:from-brand-950/90 dark:via-surface dark:to-accent-950/90">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <div className="lg:w-1/3">
            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Sparkles className="h-4 w-4 text-accent-600" />
              AI Laptop Recommender
            </div>
            <p className="mt-1 text-xs text-muted">
              Describe your course &amp; software needs to match the best free laptop.
            </p>
          </div>
          <form onSubmit={runAiMatch} className="grid flex-1 gap-3 sm:grid-cols-3">
            <Input
              placeholder="Course (e.g. B.Tech Engineering)"
              value={aiCourse}
              onChange={(e) => setAiCourse(e.target.value)}
              required
            />
            <Input
              placeholder="Tasks (e.g. PyTorch, VS Code)"
              value={aiWorkload}
              onChange={(e) => setAiWorkload(e.target.value)}
              required
            />
            <Button type="submit" variant="purple" isLoading={aiLoading}>
              Match Laptops
            </Button>
          </form>
        </div>

        {aiRecs.length > 0 && (
          <div className="mt-4 grid gap-3 border-t border-slate-200 pt-4 md:grid-cols-3 dark:border-slate-800">
            {aiRecs.map((rec) => (
              <div
                key={rec.laptopId}
                className="rounded-xl border border-accent-200 bg-surface p-3 text-xs dark:border-accent-900"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-foreground">
                    {rec.laptop.brand} {rec.laptop.model}
                  </span>
                  <Badge variant="purple">{rec.score}% match</Badge>
                </div>
                <p className="mt-1 text-muted">{rec.matchReason}</p>
                <Link
                  href={`/marketplace/${rec.laptopId}`}
                  className="mt-2 inline-block font-semibold text-brand-600 hover:underline"
                >
                  Open details →
                </Link>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Filters */}
      <Card className="mb-8 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            placeholder="Search brand, model, specs..."
            leftElement={<Search className="h-4 w-4" />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Select
            value={listingType}
            onChange={(e) => setListingType(e.target.value)}
            options={[
              { value: "all", label: "All Listing Types" },
              { value: "lending", label: "Lending Only" },
              { value: "donation", label: "Donation Only" },
            ]}
          />
          <Select
            value={ram}
            onChange={(e) => setRam(e.target.value)}
            options={[
              { value: "all", label: "Any RAM" },
              { value: "8", label: "8GB+ RAM" },
              { value: "16", label: "16GB+ RAM" },
            ]}
          />
          <Select
            value={processor}
            onChange={(e) => setProcessor(e.target.value)}
            options={[
              { value: "all", label: "Any Processor" },
              { value: "i5", label: "Intel Core i5" },
              { value: "i7", label: "Intel Core i7" },
              { value: "ryzen", label: "AMD Ryzen" },
            ]}
          />
          <Select
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
            options={[
              { value: "all", label: "Any Condition" },
              { value: "like_new", label: "Like New" },
              { value: "good", label: "Good" },
              { value: "fair", label: "Fair" },
              { value: "needs_minor_repair", label: "Needs Minor Repair" },
            ]}
          />
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<LaptopIcon className="h-6 w-6" />}
          title="No matching laptops available"
          description="Try broadening your RAM, processor, or listing-type filters."
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((l) => (
            <Card key={l.id} hoverable padding="none" className="flex flex-col overflow-hidden">
              <div className="relative h-48 w-full bg-slate-100 dark:bg-slate-900">
                {l.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={l.image_url}
                    alt={`${l.brand} ${l.model}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted">
                    <LaptopIcon className="h-12 w-12" />
                  </div>
                )}
                <div className="absolute left-3 top-3 flex gap-1.5">
                  <Badge variant={l.listing_type === "donation" ? "purple" : "blue"}>
                    {l.listing_type === "donation" ? "Donation" : "Lending"}
                  </Badge>
                  <Badge variant="green">Available</Badge>
                </div>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                      {l.brand}
                    </p>
                    <h2 className="text-base font-bold text-foreground">{l.model}</h2>
                  </div>
                  <Badge variant="outline">
                    {CONDITION_LABELS[l.condition] ?? l.condition}
                  </Badge>
                </div>

                <p className="mt-2 line-clamp-2 text-xs text-muted">{l.description}</p>

                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-surface-elevated p-2.5 text-xs">
                  <span className="flex items-center gap-1.5 truncate">
                    <Cpu className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                    <span className="truncate">{l.processor}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <HardDrive className="h-3.5 w-3.5 shrink-0 text-accent-600" />
                    {l.ram_gb}GB &bull; {l.storage_gb}GB {l.storage_type}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-muted">
                  <span className="flex items-center gap-1 truncate">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {l.location ?? "Campus"}
                  </span>
                  {l.owner?.is_verified && (
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-600">
                      <ShieldCheck className="h-3.5 w-3.5" /> Verified
                    </span>
                  )}
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2">
                  <Link href={`/marketplace/${l.id}`}>
                    <Button variant="outline" size="sm" className="w-full">
                      View Details
                    </Button>
                  </Link>
                  {profile?.role === "student" ? (
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        setSelectedLaptop(l);
                        setRequestedDays(String(Math.min(60, l.max_borrow_days || 60)));
                      }}
                    >
                      Request Laptop
                    </Button>
                  ) : (
                    <Link href="/auth/student">
                      <Button size="sm" variant="secondary" className="w-full">
                        Request Laptop
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(selectedLaptop)}
        onClose={() => setSelectedLaptop(null)}
        title={
          selectedLaptop
            ? `Request ${selectedLaptop.brand} ${selectedLaptop.model}`
            : "Request Laptop"
        }
        description="Requests are AI-moderated and reviewed directly by the donor or faculty owner."
      >
        <form onSubmit={handleRequestSubmit} className="space-y-4">
          <Input
            label="Course / Academic Need"
            required
            value={courseOrNeed}
            onChange={(e) => setCourseOrNeed(e.target.value)}
            placeholder="e.g. B.Tech — Operating Systems & Capstone"
          />
          {selectedLaptop?.listing_type === "lending" && (
            <Input
              label={`Requested Duration (Max ${selectedLaptop.max_borrow_days} days)`}
              type="number"
              min={7}
              max={selectedLaptop.max_borrow_days || 365}
              required
              value={requestedDays}
              onChange={(e) => setRequestedDays(e.target.value)}
            />
          )}
          <Textarea
            label="Why do you need this laptop?"
            required
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder="Explain your coursework or financial need clearly..."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setSelectedLaptop(null)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting}>
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
