import { NextRequest, NextResponse } from "next/server";
import { assinarTermoEscopoCliente } from "@/lib/agents/orchestrator";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    dealId: string;
    nomeAssinante: string;
    documentoCpfCnpj: string;
    emailAssinante: string;
  };

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";

  const res = await assinarTermoEscopoCliente({
    dealId: body.dealId,
    nomeAssinante: body.nomeAssinante,
    documentoCpfCnpj: body.documentoCpfCnpj,
    emailAssinante: body.emailAssinante,
    ipAssinante: ip,
  });

  return NextResponse.json(res);
}
