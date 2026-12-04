"use client";

import Link from "next/link";
import { formatBRL, formatDateTimeBR } from "@/lib/format";
import type { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";

type EstadoWorkspace = ReturnType<typeof obterEstadoCompletoWorkspace>;

export function TabCofreFinanceiro(props: { estado: EstadoWorkspace }) {
  const { estado } = props;
  const { workspace, metricas, pagamentos, deals, leads } = estado;

  function exportarCsvContabilidade() {
    const cabecalho = [
      "ID",
      "Tipo",
      "Cliente",
      "Descricao",
      "Valor_BRL",
      "Status",
      "Referencia_Asaas",
      "Confirmado_Em",
    ].join(";");

    const linhas = pagamentos.map((p) => {
      const d = deals.find((x) => x.id === p.deal_id);
      const l = leads.find((x) => x.id === d?.lead_id);
      return [
        p.id,
        p.tipo,
        `"${l?.empresa || ""}"`,
        `"${p.descricao}"`,
        p.valor_brl.toFixed(2).replace(".", ","),
        p.status,
        p.cobranca_externa_id,
        p.confirmado_em || "",
      ].join(";");
    });

    const blob = new Blob([[cabecalho, ...linhas].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cofre-socio-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ display: "grid", gap: "22px" }}>
      <section className="surface">
        <div className="section-header">
          <div>
            <h1 className="section-title">Cofre Financeiro & Garantias Pix</h1>
            <p className="section-desc">
              Exibe apenas capital real conciliado e saldos garantidos por contrato assinado
              — zero &quot;pipeline de vaidade&quot;.
            </p>
          </div>
          <button
            type="button"
            onClick={exportarCsvContabilidade}
            className="btn btn-sm"
          >
            ⬇ Exportar CSV p/ Contador
          </button>
        </div>

        <div className="metrics-strip">
          <div className="metric-cell">
            <div className="metric-label">Total Recebido & Conciliado</div>
            <div className="metric-value mono-num">
              {formatBRL(metricas.recebidoConfirmadoBrl)}
            </div>
            <div className="metric-note">Via Pix (liquidação imediata)</div>
          </div>

          <div className="metric-cell">
            <div className="metric-label">Sinais Retidos em Produção</div>
            <div className="metric-value mono-num">
              {formatBRL(metricas.sinaisEmProducaoBrl)}
            </div>
            <div className="metric-note">Regra padrão: {workspace.percentual_sinal_padrao}% upfront</div>
          </div>

          <div className="metric-cell">
            <div className="metric-label">Saldos a Liberar na Entrega</div>
            <div className="metric-value mono-num">
              {formatBRL(metricas.saldosGarantidosBrl)}
            </div>
            <div className="metric-note">Cofre bloqueado até quitação</div>
          </div>

          <div className="metric-cell">
            <div className="metric-label">
              Termômetro Anual ({workspace.regime_tributario})
            </div>
            <div className="metric-value mono-num">{metricas.percentualTetoAnual}%</div>
            <div className="metric-note">
              Teto {formatBRL(workspace.teto_anual_brl, true)}/ano
            </div>
          </div>
        </div>

        <div style={{ marginTop: "18px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
            <span>
              Uso acumulado do limite fiscal ({workspace.regime_tributario}) · Chave recebedora:{" "}
              <strong className="mono-num">{workspace.chave_pix_recebedor}</strong>
            </span>
            <span className="mono-num">
              {formatBRL(metricas.recebidoConfirmadoBrl)} /{" "}
              {formatBRL(workspace.teto_anual_brl)}
            </span>
          </div>
          <div className="progress-track">
            <div
              className={`progress-fill ${
                metricas.percentualTetoAnual >= 75 ? "amber" : ""
              }`}
              style={{ width: `${metricas.percentualTetoAnual}%` }}
            />
          </div>
        </div>
      </section>

      <section className="surface">
        <h2 style={{ fontSize: "18px", marginBottom: "14px" }}>
          Livro-Razão de Cobranças Pix & Webhooks Idempotentes
        </h2>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Cobrança / Cliente</th>
                <th>Tipo</th>
                <th>Valor (BRL)</th>
                <th>Status</th>
                <th>Confirmado em</th>
                <th>Checkout</th>
              </tr>
            </thead>
            <tbody>
              {pagamentos.map((pag) => {
                const deal = deals.find((d) => d.id === pag.deal_id);
                const lead = leads.find((l) => l.id === deal?.lead_id);
                return (
                  <tr key={pag.id}>
                    <td>
                      <div style={{ fontWeight: 650 }}>{lead?.empresa || pag.descricao}</div>
                      <div
                        className="mono-num"
                        style={{ fontSize: "11.5px", color: "var(--ink-muted)" }}
                      >
                        {pag.cobranca_externa_id}
                      </div>
                    </td>
                    <td>
                      <span className="tag tag-neutral">{pag.tipo.toUpperCase()}</span>
                    </td>
                    <td className="mono-num" style={{ fontWeight: 700 }}>
                      {formatBRL(pag.valor_brl)}
                    </td>
                    <td>
                      <span
                        className={`tag ${
                          pag.status === "confirmado" ? "tag-pine" : "tag-amber"
                        }`}
                      >
                        {pag.status === "confirmado" ? "Confirmado ✓" : "Aguardando Pix"}
                      </span>
                    </td>
                    <td className="mono-num" style={{ fontSize: "12.5px" }}>
                      {formatDateTimeBR(pag.confirmado_em)}
                    </td>
                    <td>
                      <Link href={`/pagar/${pag.id}`} className="btn btn-sm">
                        Abrir QR Pix
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
