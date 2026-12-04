import { NextRequest, NextResponse } from "next/server";
import {
  obterEstadoCompletoWorkspace,
  resolverCheckinCirurgico,
} from "@/lib/agents/orchestrator";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = (await req.json()) as {
    acao:
      | "aprovar_proposta"
      | "enviar_audio_humano"
      | "deixa_comigo"
      | "descartar";
    notaPersonalizadaOuAudio?: string;
    descontoAutorizadoPct?: number;
  };

  const res = await resolverCheckinCirurgico({
    notificacaoId: id,
    acao: body.acao,
    notaPersonalizadaOuAudio: body.notaPersonalizadaOuAudio,
    descontoAutorizadoPct: body.descontoAutorizadoPct,
  });

  return NextResponse.json({
    ...res,
    estado: obterEstadoCompletoWorkspace(),
  });
}
