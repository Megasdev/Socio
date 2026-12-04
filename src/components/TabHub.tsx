"use client";

import { useState } from "react";
import Link from "next/link";
import { formatBRL, formatDateBR, formatDateTimeBR } from "@/lib/format";
import type { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";

type EstadoWorkspace = ReturnType<typeof obterEstadoCompletoWorkspace>;

export function TabHub(props: {
  estado: EstadoWorkspace;
  ocupado: boolean;
  onAcaoOrquestrador: (acao: "toggle_ativo" | "toggle_ferias" | "rodar_ciclo" | "reset_demo") => Promise<void>;
  onIrParaAba: (aba: "hub" | "caixa" | "projetos" | "cofre" | "canais") => void;
}) {
  const { estado, ocupado, onAcaoOrquestrador, onIrParaAba } = props;
  const { workspace, metricas, checkinsPendentes, dealsFinanciadosVisiveis } = estado;
  const [mostrarBastidores, setMostrarBastidores] = useState(false);

  const proximoProjeto = dealsFinanciadosVisiveis.find((d) =>
    ["financiado", "em_producao", "entregue_previa"].includes(d.estado)
  );

  return (
    <div style={{ display: "grid", gap: "22px" }}>
      <section className="surface">
        <div className="activation-hero">
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "18px" }}>
            <div>
              <h1 style={{ fontSize: "28px" }}>
                {workspace.socio_ativo
                  ? "Sócio Comercial operando em silêncio."
                  : "Sócio Comercial em pausa."}
              </h1>
              <p className="section-desc" style={{ marginTop: "8px" }}>
                {checkinsPendentes.length === 0
                  ? "Nada exige sua decisão comercial agora. Foque apenas em construir e entregar os projetos financiados."
                  : checkinsPendentes.length === 1
                    ? "Há 1 validação cirúrgica rápida aguardando seu aval de 1 clique na Caixa Cirúrgica."
                    : `Há ${checkinsPendentes.length} validações cirúrgicas rápidas aguardando seu aval de 1 clique na Caixa Cirúrgica.`}
              </p>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center" }}>
              <button
                id="btn-ativar-socio"
                type="button"
                disabled={ocupado}
                onClick={() => onAcaoOrquestrador("toggle_ativo")}
                className={`power-button ${workspace.socio_ativo ? "is-on" : "is-off"}`}
              >
                <span className={`status-dot ${workspace.socio_ativo ? "on" : "off"}`} />
                {workspace.socio_ativo ? "SÓCIO ATIVO · Toque para Pausar" : "ATIVAR SÓCIO COMERCIAL"}
              </button>

              <button
                id="btn-rodar-ciclo"
                type="button"
                disabled={ocupado || !workspace.socio_ativo}
                onClick={() => onAcaoOrquestrador("rodar_ciclo")}
                className="btn"
              >
                {ocupado ? "Executando Agentes..." : "Executar Ciclo Autônomo Agora"}
              </button>

              <button
                id="btn-modo-ferias"
                type="button"
                disabled={ocupado}
                onClick={() => onAcaoOrquestrador("toggle_ferias")}
                className={`btn btn-sm ${workspace.modo_ferias ? "btn-amber" : ""}`}
              >
                {workspace.modo_ferias ? "Modo Férias: Ligado" : "Modo Férias"}
              </button>
            </div>
          </div>

          <div
            className="surface-compact"
            style={{
              background: "var(--bg-canvas)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: "14px",
            }}
          >
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                <span style={{ fontWeight: 600 }}>Capacidade desta semana</span>
                <span className="mono-num">
                  {metricas.capacidade.horasComprometidas}h / {metricas.capacidade.horasLivresSemana}h
                </span>
              </div>
              <div className="progress-track">
                <div
                  className={`progress-fill ${
                    metricas.capacidade.freioProspeccaoAtivo ? "amber" : ""
                  }`}
                  style={{ width: `${metricas.capacidade.ocupacaoPct}%` }}
                />
              </div>
              <p style={{ fontSize: "12px", color: "var(--ink-secondary)", marginTop: "6px" }}>
                {metricas.capacidade.freioProspeccaoAtivo
                  ? "Freio automático ativo: novas caças reduzidas para proteger seus prazos."
                  : `${metricas.capacidade.horasDisponiveis}h livres na semana para absorver novos cards pagos.`}
              </p>
            </div>

            {proximoProjeto ? (
              <div
                style={{
                  paddingTop: "12px",
                  borderTop: "1px solid var(--line-soft)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "10px",
                }}
              >
                <div>
                  <div style={{ fontSize: "11.5px", color: "var(--ink-muted)", fontWeight: 600 }}>
                    EM PRODUÇÃO AGORA
                  </div>
                  <div style={{ fontSize: "13.5px", fontWeight: 650 }}>
                    {proximoProjeto.titulo}
                  </div>
                  <div style={{ fontSize: "12px", color: "var(--ink-secondary)" }}>
                    Prazo: {formatDateBR(proximoProjeto.data_limite_entrega)} · Saldo:{" "}
                    {formatBRL(proximoProjeto.valor_saldo_brl)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onIrParaAba("projetos")}
                  className="btn btn-sm btn-primary"
                >
                  Abrir Card
                </button>
              </div>
            ) : (
              <p style={{ fontSize: "13px", color: "var(--ink-muted)" }}>
                Fila de produção limpa.
              </p>
            )}
          </div>
        </div>

        <hr className="divider" />

        <div className="metrics-strip">
          <div className="metric-cell">
            <div className="metric-label">Caixa Real Recebido (Mês)</div>
            <div className="metric-value mono-num">
              {formatBRL(metricas.recebidoConfirmadoBrl)}
            </div>
            <div className="metric-note">
              Meta {formatBRL(workspace.meta_mensal_brl, true)} ({metricas.percentualMetaMensal}%)
            </div>
          </div>

          <div className="metric-cell">
            <div className="metric-label">Saldos Garantidos na Entrega</div>
            <div className="metric-value mono-num">
              {formatBRL(metricas.saldosGarantidosBrl)}
            </div>
            <div className="metric-note">Contratos assinados em execução</div>
          </div>

          <div className="metric-cell">
            <div className="metric-label">Escudo Anti-Ruído</div>
            <div className="metric-value mono-num">{metricas.percentualRuidoFiltrado}%</div>
            <div className="metric-note">
              {metricas.ruidoFiltradoCount} leads improdutivos ocultados
            </div>
          </div>

          <div className="metric-cell">
            <div className="metric-label">Interrupções Pendentes</div>
            <div className="metric-value mono-num">{checkinsPendentes.length}</div>
            <div className="metric-note">
              {checkinsPendentes.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onIrParaAba("caixa")}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    color: "var(--amber-ink)",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Resolver em &lt;1 min →
                </button>
              ) : (
                "Foco cognitivo 100% protegido"
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="surface">
        <div className="section-header">
          <div>
            <h2 className="section-title" style={{ fontSize: "18px" }}>
              Apostas Ativas do Estrategista de Nicho (Alocação Bandit 70/30)
            </h2>
            <p className="section-desc">
              Micro-ofertas calibradas automaticamente a partir do seu inventário de habilidades.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onIrParaAba("canais")}
            className="btn btn-sm"
          >
            Editar Habilidades
          </button>
        </div>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Micro-Oferta & Nicho</th>
                <th>Score</th>
                <th>Esforço</th>
                <th>Faixa de Preço</th>
                <th>Funil</th>
              </tr>
            </thead>
            <tbody>
              {estado.ofertas
                .filter((o) => o.status !== "arquivada")
                .map((of) => (
                  <tr key={of.id}>
                    <td>
                      <div style={{ fontWeight: 650 }}>{of.titulo}</div>
                      <div style={{ fontSize: "12px", color: "var(--ink-secondary)" }}>
                        {of.nicho} · Alocação {of.alocacao_bandit_pct}% ({of.status})
                      </div>
                    </td>
                    <td className="mono-num">
                      <span className="tag tag-pine">{of.score_aposta}</span>
                    </td>
                    <td className="mono-num">{of.horas_estimadas}h</td>
                    <td className="mono-num">
                      {formatBRL(of.ticket_min_brl, true)} – {formatBRL(of.ticket_ideal_brl, true)}
                    </td>
                    <td className="mono-num" style={{ fontSize: "12.5px" }}>
                      {of.abordagens_realizadas} abord. · {of.respostas_recebidas} resp. ·{" "}
                      <strong>{of.deals_fechados} pagos</strong>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        <div
          style={{
            marginTop: "18px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <button
            id="btn-toggle-bastidores"
            type="button"
            onClick={() => setMostrarBastidores((v) => !v)}
            className="btn btn-sm"
          >
            {mostrarBastidores
              ? "Ocultar Bastidores (Arquivo Silencioso)"
              : `Ver Bastidores & Arquivo Silencioso (${
                  estado.leadsRuido.length + estado.dealsEmNegociacaoSilenciosa.length
                } itens ocultos)`}
          </button>

          <button
            type="button"
            disabled={ocupado}
            onClick={() => onAcaoOrquestrador("reset_demo")}
            className="btn btn-sm"
          >
            Restaurar Dados Iniciais
          </button>
        </div>

        {mostrarBastidores && (
          <div style={{ marginTop: "20px", display: "grid", gap: "18px" }}>
            <hr className="divider" style={{ margin: "4px 0" }} />

            <div>
              <h3 style={{ fontSize: "15px", marginBottom: "10px" }}>
                Negociações Conduzidas em Silêncio pelo Sócio (Portal do Cliente para Inspeção)
              </h3>
              <div className="clean-list">
                {estado.dealsEmNegociacaoSilenciosa.map((d) => {
                  const proto = estado.prototipos.find((p) => p.deal_id === d.id);
                  const pagSinal = estado.pagamentos.find(
                    (p) => p.deal_id === d.id && p.tipo === "sinal"
                  );
                  return (
                    <div key={d.id} className="row-item">
                      <div>
                        <div style={{ fontWeight: 650 }}>{d.titulo}</div>
                        <div style={{ fontSize: "12.5px", color: "var(--ink-secondary)" }}>
                          Estado atual: <strong>{d.estado}</strong> · Ticket:{" "}
                          <span className="mono-num">{formatBRL(d.valor_total_brl)}</span>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        {proto && (
                          <Link
                            href={`/preview/${proto.slug_publico}`}
                            className="btn btn-sm"
                          >
                            Prévia
                          </Link>
                        )}
                        <Link href={`/proposta/${d.id}`} className="btn btn-sm">
                          Proposta
                        </Link>
                        <Link href={`/assinar/${d.id}`} className="btn btn-sm">
                          Termo
                        </Link>
                        {pagSinal && (
                          <Link
                            href={`/pagar/${pagSinal.id}`}
                            className="btn btn-sm btn-primary"
                          >
                            Pix Sinal
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 style={{ fontSize: "15px", marginBottom: "10px" }}>
                Ruído Filtrado Automaticamente (Pechincheiros, Sem Resposta, Opt-Out LGPD)
              </h3>
              <div className="clean-list">
                {estado.leadsRuido.map((lr) => (
                  <div key={lr.id} className="row-item">
                    <div>
                      <strong>{lr.empresa}</strong> ({lr.cidade_uf})
                      <div style={{ fontSize: "12.5px", color: "var(--ink-secondary)" }}>
                        {lr.motivo_descarte}
                      </div>
                    </div>
                    <span className="tag tag-neutral">{lr.status_ruido}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 style={{ fontSize: "15px", marginBottom: "10px" }}>
                Trilha de Auditoria dos Agentes
              </h3>
              <div className="clean-list">
                {estado.execucoes.slice(0, 8).map((ex) => (
                  <div key={ex.id} className="row-item">
                    <div>
                      <strong>{ex.agente}</strong> · {ex.acao}
                      <div style={{ fontSize: "12.5px", color: "var(--ink-secondary)" }}>
                        {ex.resumo}
                      </div>
                    </div>
                    <span className="mono-num" style={{ fontSize: "11.5px", color: "var(--ink-muted)" }}>
                      {formatDateTimeBR(ex.criado_em)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
