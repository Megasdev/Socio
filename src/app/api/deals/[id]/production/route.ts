import { NextRequest, NextResponse } from "next/server";
import {
  executarAcaoCardProducao,
  obterEstadoCompletoWorkspace,
} from "@/lib/agents/orchestrator";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = (await req.json()) as {
    acao:
      | "iniciar_construcao"
      | "toggle_checklist"
      | "toggle_roadmap"
      | "toggle_material"
      | "registrar_horas"
      | "criar_aditivo_escopo"
      | "entregar_cobrar_saldo";
    itemId?: string;
    indice?: number;
    horasReais?: number;
    pedidoExtraCliente?: string;
    horasExtrasEstimadas?: number;
  };

  const res = await executarAcaoCardProducao({
    dealId: id,
    ...body,
  });

  return NextResponse.json({
    ...res,
    estado: obterEstadoCompletoWorkspace(),
  });
}
