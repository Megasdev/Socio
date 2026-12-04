import { cfg } from "@/lib/config";
import { NextRequest, NextResponse } from "next/server";
import { processarWebhookPagamentoPix } from "@/lib/agents/orchestrator";
import { newId } from "@/lib/format";

/**
 * Webhook Oficial Asaas Pix (PAYMENT_RECEIVED / PAYMENT_CONFIRMED).
 * Valida token 'asaas-access-token' quando ASAAS_WEBHOOK_TOKEN está configurado,
 * garante idempotência por event_id e aciona a trava de banco de dados.
 */
export async function POST(req: NextRequest) {
  const expectedToken = cfg("ASAAS_WEBHOOK_TOKEN");
  if (expectedToken) {
    const incomingToken = req.headers.get("asaas-access-token");
    if (incomingToken !== expectedToken) {
      return NextResponse.json(
        { erro: "Token de webhook Asaas inválido" },
        { status: 401 }
      );
    }
  }

  const body = (await req.json()) as {
    id?: string;
    event?: string;
    pagamentoId?: string;
    payment?: {
      id?: string;
      status?: string;
    };
  };

  const evento = body.event || "PAYMENT_RECEIVED";
  if (evento !== "PAYMENT_RECEIVED" && evento !== "PAYMENT_CONFIRMED") {
    return NextResponse.json({ ok: true, ignorado: true, evento });
  }

  const resultado = processarWebhookPagamentoPix({
    provedor: "asaas_pix",
    eventId: body.id || `evt_${newId()}`,
    pagamentoId: body.pagamentoId,
    cobrancaExternaId: body.payment?.id,
    payloadBruto: body as Record<string, unknown>,
  });

  if (!resultado.ok && resultado.erroTrava) {
    return NextResponse.json(resultado, { status: 422 });
  }

  return NextResponse.json(resultado);
}
