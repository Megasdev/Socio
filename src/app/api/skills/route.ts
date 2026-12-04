import { NextRequest, NextResponse } from "next/server";
import { descobrirOfertasPorHabilidades } from "@/lib/agents/niche-strategist";
import { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";
import {
  DEFAULT_WORKSPACE_ID,
  getDb,
  lerHabilidades,
  lerWorkspace,
} from "@/lib/db";
import { newId } from "@/lib/format";
import type { CategoriaHabilidade } from "@/lib/types";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    acao: "adicionar_habilidade" | "toggle_habilidade" | "redescobrir_ofertas";
    habilidadeId?: string;
    nome?: string;
    categoria?: CategoriaHabilidade;
    nivel?: number;
    horas_tipicas?: number;
    preferencia?: number;
    descricao_entregavel?: string;
  };

  const db = getDb();

  if (body.acao === "adicionar_habilidade" && body.nome && body.categoria) {
    db.prepare(
      `INSERT INTO habilidades (id, workspace_id, nome, categoria, nivel, horas_tipicas, preferencia, descricao_entregavel, ativa)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
    ).run(
      newId(),
      DEFAULT_WORKSPACE_ID,
      body.nome,
      body.categoria,
      body.nivel ?? 5,
      body.horas_tipicas ?? 14,
      body.preferencia ?? 5,
      body.descricao_entregavel || "Entrega sob medida com escopo fechado"
    );
  }

  if (body.acao === "toggle_habilidade" && body.habilidadeId) {
    db.prepare(
      "UPDATE habilidades SET ativa = CASE WHEN ativa = 1 THEN 0 ELSE 1 END WHERE id = ?"
    ).run(body.habilidadeId);
  }

  if (
    body.acao === "redescobrir_ofertas" ||
    body.acao === "adicionar_habilidade" ||
    body.acao === "toggle_habilidade"
  ) {
    const ws = lerWorkspace(db, DEFAULT_WORKSPACE_ID);
    const habs = lerHabilidades(db, DEFAULT_WORKSPACE_ID);
    const ofertasRecalculadas = descobrirOfertasPorHabilidades({
      workspace: ws,
      habilidades: habs,
    });

    db.prepare(
      "UPDATE ofertas SET status = 'arquivada' WHERE workspace_id = ? AND deals_fechados = 0"
    ).run(DEFAULT_WORKSPACE_ID);

    for (const o of ofertasRecalculadas) {
      const existente = db
        .prepare(
          "SELECT id FROM ofertas WHERE workspace_id = ? AND titulo = ?"
        )
        .get(DEFAULT_WORKSPACE_ID, o.titulo) as { id?: string } | undefined;

      if (existente?.id) {
        db.prepare(
          `UPDATE ofertas SET status = ?, score_aposta = ?, alocacao_bandit_pct = ?, ticket_min_brl = ?, ticket_alvo_brl = ?, ticket_ideal_brl = ?, horas_estimadas = ? WHERE id = ?`
        ).run(
          o.status,
          o.score_aposta,
          o.alocacao_bandit_pct,
          o.ticket_min_brl,
          o.ticket_alvo_brl,
          o.ticket_ideal_brl,
          o.horas_estimadas,
          existente.id
        );
      } else {
        db.prepare(
          `INSERT INTO ofertas (
            id, workspace_id, habilidade_id, titulo, nicho, perfil_comprador, dor_urgente,
            promessa_tangivel, tipo_prototipo, ticket_min_brl, ticket_alvo_brl, ticket_ideal_brl,
            horas_estimadas, score_aposta, alocacao_bandit_pct, orcamento_abordagens,
            abordagens_realizadas, respostas_recebidas, deals_fechados, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?)`
        ).run(
          newId(),
          o.workspace_id,
          o.habilidade_id,
          o.titulo,
          o.nicho,
          o.perfil_comprador,
          o.dor_urgente,
          o.promessa_tangivel,
          o.tipo_prototipo,
          o.ticket_min_brl,
          o.ticket_alvo_brl,
          o.ticket_ideal_brl,
          o.horas_estimadas,
          o.score_aposta,
          o.alocacao_bandit_pct,
          o.orcamento_abordagens,
          o.status
        );
      }
    }
  }

  return NextResponse.json({
    ok: true,
    estado: obterEstadoCompletoWorkspace(),
  });
}
