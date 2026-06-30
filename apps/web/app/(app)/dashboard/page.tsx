"use client";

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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { dashboardApi } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";

const kpiConfig: Array<{
  key: keyof import("@/lib/api/types").DashboardKpis;
  label: string;
  icon: typeof Search;
  format?: "currency" | "usd";
}> = [
  { key: "licitacoesMonitoradas", label: "Licitações monitoradas", icon: Search },
  { key: "valorTotalEstimado", label: "Valor total estimado", icon: DollarSign, format: "currency" },
  { key: "alertasAtivos", label: "Alertas ativos", icon: AlertTriangle },
  { key: "novosEditais30d", label: "Novos editais (30d)", icon: TrendingUp },
  { key: "pdfsIndexados", label: "PDFs indexados", icon: FileText },
  { key: "consultasIa", label: "Consultas IA", icon: Brain },
  { key: "custoIaUsd", label: "Custo IA (USD)", icon: DollarSign, format: "usd" },
  { key: "resumosGerados", label: "Resumos gerados", icon: Sparkles },
];

export default function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard", "kpis"],
    queryFn: dashboardApi.getKpis,
  });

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
            <Card key={kpi.key}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-zinc-500">{kpi.label}</CardTitle>
                <Icon className="h-4 w-4 text-zinc-400" />
              </CardHeader>
              <CardContent>
                {isLoading ? <Skeleton className="h-8 w-24" /> : <p className="text-2xl font-bold">{display}</p>}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
