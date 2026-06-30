import Link from "next/link";
import { XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function BillingCancelPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="max-w-md text-center">
        <CardHeader>
          <XCircle className="mx-auto mb-2 h-12 w-12 text-zinc-400" />
          <CardTitle>Checkout cancelado</CardTitle>
          <CardDescription>
            O processo de assinatura foi cancelado. Nenhuma cobrança foi realizada.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Button asChild className="w-full">
            <Link href="/billing">Tentar novamente</Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link href="/dashboard">Ir ao dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
