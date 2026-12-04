import { NextResponse } from "next/server";
import { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";

export const dynamic = "force-dynamic";

export async function GET() {
  const estado = obterEstadoCompletoWorkspace();
  return NextResponse.json(estado);
}
