import { NextRequest, NextResponse } from "next/server";
import { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";
import { DEFAULT_WORKSPACE_ID, getDb } from "@/lib/db";
import type { EtapaFluxo, ModoAutonomia, TipoCanal } from "@/lib/types";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    acao:
      | "atualizar_celula_matriz"
      | "toggle_conexao_canal"
      | "atualizar_guardrails";
    canal?: TipoCanal;
    etapa?: EtapaFluxo;
    modo?: ModoAutonomia;
    canalId?: string;
    piso_projeto_brl?: number;
    percentual_sinal_padrao?: number;
    desconto_avista_max_pct?: number;
    horas_livres_semana?: number;
    meta_mensal_brl?: number;
    custo_hora_minimo_brl?: number;
    limite_diario_abordagens?: number;
    chave_pix_recebedor?: string;
    regime_tributario?: "MEI" | "SIMPLES" | "LUCRO_PRESUMIDO" | "PF";
  };

  const db = getDb();

  if (body.acao === "atualizar_celula_matriz" && body.canal && body.etapa && body.modo) {
    // Regra de segurança anti-ban: LinkedIn e TikTok permanecem em rascunho na prospecção fria
    const modoSeguro: ModoAutonomia =
      (body.canal === "linkedin" || body.canal === "tiktok") &&
      body.etapa === "prospeccao"
        ? "rascunho"
        : body.modo;

    db.prepare(
      "UPDATE politicas_autonomia SET modo = ? WHERE workspace_id = ? AND canal = ? AND etapa = ?"
    ).run(modoSeguro, DEFAULT_WORKSPACE_ID, body.canal, body.etapa);
  }

  if (body.acao === "toggle_conexao_canal" && body.canalId) {
    db.prepare(
      "UPDATE canais SET conectado = CASE WHEN conectado = 1 THEN 0 ELSE 1 END WHERE id = ?"
    ).run(body.canalId);
  }

  if (body.acao === "atualizar_guardrails") {
    const atual = obterEstadoCompletoWorkspace().workspace;
    const tetoRegime =
      body.regime_tributario === "MEI"
        ? 81000
        : body.regime_tributario === "SIMPLES"
          ? 4800000
          : atual.teto_anual_brl;

    db.prepare(
      `UPDATE workspaces SET
        piso_projeto_brl = ?,
        percentual_sinal_padrao = ?,
        desconto_avista_max_pct = ?,
        horas_livres_semana = ?,
        meta_mensal_brl = ?,
        custo_hora_minimo_brl = ?,
        limite_diario_abordagens = ?,
        chave_pix_recebedor = ?,
        regime_tributario = ?,
        teto_anual_brl = ?
       WHERE id = ?`
    ).run(
      body.piso_projeto_brl ?? atual.piso_projeto_brl,
      body.percentual_sinal_padrao ?? atual.percentual_sinal_padrao,
      body.desconto_avista_max_pct ?? atual.desconto_avista_max_pct,
      body.horas_livres_semana ?? atual.horas_livres_semana,
      body.meta_mensal_brl ?? atual.meta_mensal_brl,
      body.custo_hora_minimo_brl ?? atual.custo_hora_minimo_brl,
      body.limite_diario_abordagens ?? atual.limite_diario_abordagens,
      body.chave_pix_recebedor ?? atual.chave_pix_recebedor,
      body.regime_tributario ?? atual.regime_tributario,
      tetoRegime,
      DEFAULT_WORKSPACE_ID
    );
  }

  return NextResponse.json({
    ok: true,
    estado: obterEstadoCompletoWorkspace(),
  });
}
