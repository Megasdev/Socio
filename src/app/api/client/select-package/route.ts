import { NextRequest, NextResponse } from "next/server";
import { selecionarPacotePropostaCliente } from "@/lib/agents/orchestrator";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    dealId: string;
    pacote: "bom" | "melhor" | "ideal";
    usarDescontoPixAvista?: boolean;
  };

  const res = await selecionarPacotePropostaCliente(body);
  return NextResponse.json(res);
}
