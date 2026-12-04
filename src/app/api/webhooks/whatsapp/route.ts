import { cfg } from "@/lib/config";
import { NextRequest, NextResponse } from "next/server";
import { detectarPedidoOptOut, hashIdentificadorContato } from "@/lib/agents/sentinel";
import { DEFAULT_WORKSPACE_ID, getDb } from "@/lib/db";

/**
 * Webhook Oficial Meta / WhatsApp Cloud API (GET verificação + POST mensagens inbound).
 * Respeita opt-out instantâneo (LGPD) e registra mensagens de clientes.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expected = cfg("WHATSAPP_VERIFY_TOKEN") || "socio_verify_token";
  if (mode === "subscribe" && token === expected && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ erro: "Verificação falhou" }, { status: 403 });
}

export async function POST(req: NextRequest) {
  const payload = (await req.json()) as {
    from?: string;
    text?: string;
  };

  const remetente = payload.from || "";
  const texto = payload.text || "";

  if (remetente && texto && detectarPedidoOptOut(texto)) {
    const db = getDb();
    db.prepare(
      `INSERT OR IGNORE INTO supressao_global (workspace_id, canal, identificador_hash, motivo, criado_em)
       VALUES (?, 'whatsapp', ?, 'Opt-out via webhook WhatsApp', ?)`
    ).run(
      DEFAULT_WORKSPACE_ID,
      hashIdentificadorContato(remetente),
      new Date().toISOString()
    );
    return NextResponse.json({ ok: true, suprimidoLgpd: true });
  }

  return NextResponse.json({ ok: true });
}
