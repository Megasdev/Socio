import { NextRequest, NextResponse } from "next/server";
import {
  executarCicloAutonomoSocio,
  obterEstadoCompletoWorkspace,
} from "@/lib/agents/orchestrator";
import {
  DEFAULT_WORKSPACE_ID,
  getDb,
  inserirExecucaoAgente,
  resetDatabaseForSeed,
} from "@/lib/db";
import { newId } from "@/lib/format";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    acao:
      | "toggle_ativo"
      | "toggle_ferias"
      | "panico_pausar_tudo"
      | "rodar_ciclo"
      | "marcar_rascunho_enviado"
      | "reset_demo";
    mensagemId?: string;
  };

  const db = getDb();
  const agora = new Date().toISOString();

  if (body.acao === "reset_demo") {
    resetDatabaseForSeed();
    return NextResponse.json({
      ok: true,
      mensagem: "Ambiente restaurado ao estado inicial de demonstração.",
      estado: obterEstadoCompletoWorkspace(),
    });
  }

  if (body.acao === "toggle_ativo") {
    db.prepare(
      "UPDATE workspaces SET socio_ativo = CASE WHEN socio_ativo = 1 THEN 0 ELSE 1 END WHERE id = ?"
    ).run(DEFAULT_WORKSPACE_ID);
    return NextResponse.json({
      ok: true,
      estado: obterEstadoCompletoWorkspace(),
    });
  }

  if (body.acao === "toggle_ferias") {
    db.prepare(
      "UPDATE workspaces SET modo_ferias = CASE WHEN modo_ferias = 1 THEN 0 ELSE 1 END WHERE id = ?"
    ).run(DEFAULT_WORKSPACE_ID);
    return NextResponse.json({
      ok: true,
      estado: obterEstadoCompletoWorkspace(),
    });
  }

  if (body.acao === "panico_pausar_tudo") {
    db.prepare(
      "UPDATE workspaces SET socio_ativo = 0, modo_ferias = 1 WHERE id = ?"
    ).run(DEFAULT_WORKSPACE_ID);
    db.prepare(
      "UPDATE politicas_autonomia SET modo = 'rascunho' WHERE workspace_id = ?"
    ).run(DEFAULT_WORKSPACE_ID);
    inserirExecucaoAgente(db, {
      id: newId(),
      workspace_id: DEFAULT_WORKSPACE_ID,
      deal_id: null,
      agente: "Central de Segurança",
      acao: "Botão de Pânico Acionado",
      resumo:
        "Sócio Comercial pausado imediatamente e todos os canais revertidos para Modo Rascunho.",
      custo_brl: 0,
      visivel_apenas_bastidores: false,
      criado_em: agora,
    });
    return NextResponse.json({
      ok: true,
      mensagem:
        "Parada imediata concluída: Sócio pausado e todos os canais em Modo Rascunho.",
      estado: obterEstadoCompletoWorkspace(),
    });
  }

  if (body.acao === "marcar_rascunho_enviado" && body.mensagemId) {
    db.prepare(
      "UPDATE mensagens SET status_envio = 'enviada' WHERE id = ?"
    ).run(body.mensagemId);
    return NextResponse.json({
      ok: true,
      estado: obterEstadoCompletoWorkspace(),
    });
  }

  if (body.acao === "rodar_ciclo") {
    const resultado = await executarCicloAutonomoSocio({
      ignorarJanelaHorario: true,
    });
    return NextResponse.json({
      ok: resultado.executado,
      resumoPassos: resultado.resumoPassos,
      novoDealId: resultado.novoDealId,
      estado: obterEstadoCompletoWorkspace(),
    });
  }

  return NextResponse.json({ ok: false }, { status: 400 });
}
