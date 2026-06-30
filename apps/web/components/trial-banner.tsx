"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { billingApi } from "@/lib/api";
import { Button } from "@/components/ui/button";

export function TrialBanner() {
  const { data } = useQuery({
    queryKey: ["billing", "subscription"],
    queryFn: billingApi.getSubscription,
    retry: false,
  });

  if (!data) return null;

  const isTrial = data.status === "TRIAL" || data.planId === "FREE";
  if (!isTrial) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 lg:px-6">
      <p>
        Você está no plano <strong>{data.planName}</strong>
        {data.trialEndsAt && (
          <> — trial até {new Date(data.trialEndsAt).toLocaleDateString("pt-BR")}</>
        )}
      </p>
      <Button asChild size="sm" variant="outline" className="border-amber-300 bg-white">
        <Link href="/billing">Ver planos</Link>
      </Button>
    </div>
  );
}
