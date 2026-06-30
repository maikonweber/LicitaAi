import Link from "next/link";
import { CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function BillingSuccessPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="max-w-md text-center">
        <CardHeader>
          <CheckCircle className="mx-auto mb-2 h-12 w-12 text-emerald-600" />
          <CardTitle>Assinatura confirmada!</CardTitle>
          <CardDescription>
            Seu pagamento foi processado com sucesso. O plano será ativado em instantes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild className="w-full">
            <Link href="/billing">Voltar ao billing</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
