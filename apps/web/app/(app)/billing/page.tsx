"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { billingApi } from "@/lib/api";
import type { BillablePlanId } from "@/lib/api/types";
import { Role } from "@/lib/auth/rbac";
import { useCan } from "@/hooks/use-auth";
import { formatCurrency, formatDate, formatPlanFeature, formatPlanLimit } from "@/lib/utils";

export default function BillingPage() {
  const canManage = useCan(Role.ADMIN);
  const canViewInvoices = useCan(Role.MANAGER);

  const { data: plans, isLoading: plansLoading } = useQuery({
    queryKey: ["billing", "plans"],
    queryFn: billingApi.listPlans,
  });

  const { data: subscription, isLoading: subLoading } = useQuery({
    queryKey: ["billing", "subscription"],
    queryFn: billingApi.getSubscription,
  });

  const { data: invoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ["billing", "invoices"],
    queryFn: billingApi.listInvoices,
    enabled: canViewInvoices,
  });

  const subscribeMutation = useMutation({
    mutationFn: (planId: BillablePlanId) => billingApi.subscribe(planId),
    onSuccess: (data) => {
      window.location.href = data.checkoutUrl;
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const cancelMutation = useMutation({
    mutationFn: billingApi.cancel,
    onSuccess: () => toast.success("Assinatura será cancelada ao fim do período"),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-8">
      <div>
        {canManage ? (
          <>
            <h1 className="text-2xl font-bold">Gerenciar plano</h1>
            <p className="text-zinc-500">Gerencie a assinatura e o faturamento da sua conta</p>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold">Escolha seu plano</h1>
            <p className="text-zinc-500">
              Veja os planos disponíveis. Peça a um administrador da conta para assinar ou
              alterar o plano.
            </p>
          </>
        )}
      </div>

      {subLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : subscription ? (
        <Card>
          <CardHeader>
            <CardTitle>Assinatura atual</CardTitle>
            <CardDescription>
              Plano {subscription.planName} · Status {subscription.status}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-4">
            <div className="grid gap-2 text-sm sm:grid-cols-4">
              <div>
                <p className="text-zinc-500">Assentos</p>
                <p className="font-medium">{formatPlanLimit(subscription.limits.seats)}</p>
              </div>
              <div>
                <p className="text-zinc-500">Alertas</p>
                <p className="font-medium">{formatPlanLimit(subscription.limits.alerts)}</p>
              </div>
              <div>
                <p className="text-zinc-500">Tokens IA</p>
                <p className="font-medium">{formatPlanLimit(subscription.limits.aiTokens)}</p>
              </div>
              <div>
                <p className="text-zinc-500">Storage</p>
                <p className="font-medium">{formatPlanLimit(subscription.limits.storageMb, "MB")}</p>
              </div>
            </div>
            {canManage && subscription.status === "ACTIVE" && (
              <Button
                variant="outline"
                onClick={() => cancelMutation.mutate()}
                disabled={cancelMutation.isPending}
              >
                Cancelar assinatura
              </Button>
            )}
          </CardContent>
        </Card>
      ) : null}

      <div>
        <h2 className="mb-4 text-lg font-semibold">Planos disponíveis</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {plansLoading
            ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-48" />)
            : plans?.map((plan) => {
                const isCurrent = subscription?.planId === plan.id;
                return (
                  <Card key={plan.id} className={isCurrent ? "border-emerald-500" : ""}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle>{plan.name}</CardTitle>
                        {isCurrent && <Badge className="bg-emerald-600">Atual</Badge>}
                      </div>
                      <CardDescription>
                        {plan.priceCents === 0
                          ? "Grátis"
                          : formatCurrency(plan.priceCents / 100) + "/mês"}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <ul className="space-y-1 text-sm text-zinc-600">
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-emerald-600" />
                          {formatPlanFeature(plan.limits.seats, "assentos")}
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-emerald-600" />
                          {formatPlanFeature(plan.limits.alerts, "alertas")}
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-emerald-600" />
                          {formatPlanFeature(plan.limits.aiTokens, "tokens IA")}
                        </li>
                      </ul>
                      {plan.billable && !isCurrent && (
                        canManage ? (
                          <Button
                            className="w-full"
                            onClick={() => subscribeMutation.mutate(plan.id as BillablePlanId)}
                            disabled={subscribeMutation.isPending}
                          >
                            {subscribeMutation.isPending ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              "Assinar"
                            )}
                          </Button>
                        ) : (
                          <p className="text-xs text-zinc-400">
                            Peça a um administrador para assinar
                          </p>
                        )
                      )}
                    </CardContent>
                  </Card>
                );
              })}
        </div>
      </div>

      {canViewInvoices && (
        <div>
          <h2 className="mb-4 text-lg font-semibold">Faturas</h2>
          <Card>
            <CardContent className="p-0">
              {invoicesLoading ? (
                <div className="p-6">
                  <Skeleton className="h-20 w-full" />
                </div>
              ) : !invoices?.length ? (
                <p className="p-6 text-sm text-zinc-500">Nenhuma fatura encontrada.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data</TableHead>
                      <TableHead>Valor</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell>{formatDate(inv.createdAt)}</TableCell>
                        <TableCell>{formatCurrency(inv.amountCents / 100, inv.currency)}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{inv.status}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
