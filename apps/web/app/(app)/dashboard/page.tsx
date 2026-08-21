"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Brain,
  DollarSign,
  FileText,
  Search,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { dashboardApi } from "@/lib/api";
import { Role } from "@/lib/auth/rbac";
import { useCan } from "@/hooks/use-auth";
import { formatCurrency } from "@/lib/utils";

const kpiConfig: Array<{
  key: keyof import("@/lib/api/types").DashboardKpis;
  label: string;
  icon: typeof Search;
  format?: "currency" | "usd";
  href: string;
}> = [
  { key: "licitacoesMonitoradas", label: "Licitações monitoradas", icon: Search, href: "/licitacoes" },
  { key: "valorTotalEstimado", label: "Valor total estimado", icon: DollarSign, format: "currency", href: "/licitacoes" },
  { key: "alertasAtivos", label: "Alertas ativos", icon: AlertTriangle, href: "/alertas" },
  { key: "novosEditais30d", label: "Novos editais (30d)", icon: TrendingUp, href: "/licitacoes" },
  { key: "pdfsIndexados", label: "PDFs indexados", icon: FileText, href: "/analises/documentos" },
  { key: "consultasIa", label: "Consultas IA", icon: Brain, href: "/analises/ia" },
  { key: "custoIaUsd", label: "Custo IA (USD)", icon: DollarSign, format: "usd", href: "/analises/ia" },
  { key: "resumosGerados", label: "Resumos gerados", icon: Sparkles, href: "/analises/resumos" },
];

export default function DashboardPage() {
  const router = useRouter();
  const canAccess = useCan(Role.MANAGER);

  useEffect(() => {
    if (!canAccess) router.replace("/licitacoes");
  }, [canAccess, router]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard", "kpis"],
    queryFn: dashboardApi.getKpis,
    enabled: canAccess,
  });

  if (!canAccess) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-zinc-500">Visão geral das oportunidades e uso de IA</p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Não foi possível carregar os KPIs.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiConfig.map((kpi) => {
          const Icon = kpi.icon;
          const value = data?.[kpi.key];
          let display = "—";

          if (value != null) {
            if (kpi.format === "currency") display = formatCurrency(value);
            else if (kpi.format === "usd") display = `US$ ${value.toFixed(2)}`;
            else display = String(value);
          }

          return (
            <Link key={kpi.key} href={kpi.href} className="block">
              <Card className="cursor-pointer transition hover:border-emerald-400 hover:shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-zinc-500">{kpi.label}</CardTitle>
                  <Icon className="h-4 w-4 text-zinc-400" />
                </CardHeader>
                <CardContent>
                  {isLoading ? <Skeleton className="h-8 w-24" /> : <p className="text-2xl font-bold">{display}</p>}
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
