"use client";

import { useState } from "react";
import Link from "next/link";
import { formatBRL, formatDateBR } from "@/lib/format";
import type { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";

type EstadoWorkspace = ReturnType<typeof obterEstadoCompletoWorkspace>;

export function TabProjetosFechados(props: {
  estado: EstadoWorkspace;
  ocupado: boolean;
  onAcaoCard: (
    dealId: string,
    payload: {
      acao:
        | "iniciar_construcao"
        | "toggle_checklist"
        | "toggle_roadmap"
        | "toggle_material"
        | "registrar_horas"
        | "criar_aditivo_escopo"
        | "entregar_cobrar_saldo";
      itemId?: string;
      indice?: number;
      horasReais?: number;
      pedidoExtraCliente?: string;
      horasExtrasEstimadas?: number;
    }
  ) => Promise<void>;
}) {
  const { estado, ocupado, onAcaoCard } = props;
  const deals = estado.dealsFinanciadosVisiveis;
  const [dealSelecionadoId, setDealSelecionadoId] = useState<string>(
    deals[0]?.id ?? ""
  );
  const [subAba, setSubAba] = useState<
    "resumo" | "escopo" | "prototipo" | "roadmap" | "entrega"
  >("resumo");
  const [pedidoAditivo, setPedidoAditivo] = useState("");
  const [horasAditivo, setHorasAditivo] = useState(5);
  const [horasReaisInput, setHorasReaisInput] = useState<string>("");

  const dealAtivo =
    deals.find((d) => d.id === dealSelecionadoId) ?? deals[0] ?? null;

  if (!dealAtivo) {
    return (
      <section className="surface">
        <h1 className="section-title">Cards de Projeto Fechado</h1>
        <p className="section-desc" style={{ marginTop: "8px" }}>
          Nenhum deal atravessou o portão financeiro ainda. Deals sem Termo Assinado + Sinal
          Pix confirmado são bloqueados automaticamente pelo banco de dados.
        </p>
      </section>
    );
  }

  const card = estado.cards.find((c) => c.deal_id === dealAtivo.id);
  const lead = estado.leads.find((l) => l.id === dealAtivo.lead_id);
  const escopo = estado.escopos.find((e) => e.deal_id === dealAtivo.id);
  const prototipo = estado.prototipos.find((p) => p.deal_id === dealAtivo.id);
  const pagSinal = estado.pagamentos.find(
    (p) => p.deal_id === dealAtivo.id && p.tipo === "sinal"
  );
  const pagSaldo = estado.pagamentos.find(
    (p) => p.deal_id === dealAtivo.id && p.tipo === "saldo"
  );
  const aditivosDeal = estado.aditivos.filter((a) => a.deal_id === dealAtivo.id);

  const concluidosChecklist = (card?.checklist_entregaveis ?? []).filter(
    (i) => i.concluido
  ).length;
  const totalChecklist = (card?.checklist_entregaveis ?? []).length || 1;

  return (
    <div style={{ display: "grid", gap: "20px" }}>
      {/* Seletor horizontal de Cards Financiados */}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        {deals.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setDealSelecionadoId(d.id)}
            className={`btn ${d.id === dealAtivo.id ? "btn-primary" : ""}`}
          >
            <span>{d.titulo.split("—")[1]?.trim() || d.titulo}</span>
            <span className="mono-num" style={{ opacity: 0.85 }}>
              · {formatBRL(d.valor_total_brl, true)}
            </span>
          </button>
        ))}
      </div>

      <section className="surface">
        {/* Cabeçalho Executivo do Card */}
        <div className="section-header">
          <div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              <span
                className={`tag ${
                  dealAtivo.estado === "encerrado" || dealAtivo.estado === "pago_final"
                    ? "tag-pine"
                    : "tag-amber"
                }`}
              >
                {dealAtivo.estado === "financiado"
                  ? "✓ SINAL PAGO · PRONTO P/ INICIAR"
                  : dealAtivo.estado === "em_producao"
                    ? "⚙ EM CONSTRUÇÃO"
                    : dealAtivo.estado === "entregue_previa"
                      ? "📤 PRÉVIA ENTREGUE · AGUARDANDO SALDO PIX"
                      : "✓ PROJETO 100% QUITADO & ENCERRADO"}
              </span>
              <span className="mono-num" style={{ fontSize: "12.5px", color: "var(--ink-muted)" }}>
                Prazo realista: {formatDateBR(dealAtivo.data_limite_entrega)} (
                {dealAtivo.prazo_dias_uteis} dias úteis)
              </span>
            </div>

            <h1 style={{ fontSize: "24px", marginTop: "8px" }}>{dealAtivo.titulo}</h1>
            <p className="section-desc">{card?.perfil_cliente_resumo}</p>
          </div>

          <div style={{ textAlign: "right" }}>
            <div className="mono-num" style={{ fontSize: "26px", fontWeight: 700 }}>
              {formatBRL(dealAtivo.valor_total_brl)}
            </div>
            <div className="mono-num" style={{ fontSize: "12.5px", color: "var(--brand-pine)" }}>
              Sinal {formatBRL(dealAtivo.valor_sinal_brl)} ✓ · Saldo{" "}
              {formatBRL(dealAtivo.valor_saldo_brl)}{" "}
              {pagSaldo?.status === "confirmado" ? "✓" : "na entrega"}
            </div>
          </div>
        </div>

        {/* Sub-navegação interna do Card */}
        <div className="nav-tabs" style={{ marginBottom: "22px" }}>
          <button
            type="button"
            onClick={() => setSubAba("resumo")}
            className={`nav-tab ${subAba === "resumo" ? "active" : ""}`}
          >
            1. Cliente & Insumos
          </button>
          <button
            type="button"
            onClick={() => setSubAba("escopo")}
            className={`nav-tab ${subAba === "escopo" ? "active" : ""}`}
          >
            2. Escopo Blindado ({concluidosChecklist}/{totalChecklist})
          </button>
          <button
            type="button"
            onClick={() => setSubAba("prototipo")}
            className={`nav-tab ${subAba === "prototipo" ? "active" : ""}`}
          >
            3. Protótipo & Pacote Inicial
          </button>
          <button
            type="button"
            onClick={() => setSubAba("roadmap")}
            className={`nav-tab ${subAba === "roadmap" ? "active" : ""}`}
          >
            4. Plano de Build
          </button>
          <button
            type="button"
            onClick={() => setSubAba("entrega")}
            className={`nav-tab ${subAba === "entrega" ? "active" : ""}`}
          >
            5. Entregar & Receber Saldo
          </button>
        </div>

        {subAba === "resumo" && card && (
          <div style={{ display: "grid", gap: "18px" }}>
            <div className="surface-compact" style={{ background: "var(--bg-canvas)" }}>
              <strong style={{ fontSize: "14px" }}>Dor Real Diagnosticada & Contexto</strong>
              <p style={{ fontSize: "14px", color: "var(--ink-secondary)", marginTop: "6px" }}>
                {card.dor_diagnosticada}
              </p>
              <p style={{ fontSize: "13px", color: "var(--ink-muted)", marginTop: "8px" }}>
                <strong>Garantia Financeira:</strong> Cobrança Pix do sinal (
                <span className="mono-num">{pagSinal?.cobranca_externa_id}</span>) compensada;
                Termo v{escopo?.versao} assinado por {lead?.nome_contato}.
              </p>
            </div>

            <div>
              <h2 style={{ fontSize: "16px", marginBottom: "10px" }}>
                Insumos que o Cliente Deve Fornecer (O Sócio cobra automaticamente)
              </h2>
              <div className="clean-list">
                {card.materiais_cliente_status.map((mat, idx) => (
                  <label
                    key={idx}
                    className="row-item"
                    style={{ cursor: "pointer", alignItems: "center" }}
                  >
                    <span style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <input
                        type="checkbox"
                        checked={mat.recebido}
                        onChange={() =>
                          onAcaoCard(dealAtivo.id, {
                            acao: "toggle_material",
                            indice: idx,
                          })
                        }
                      />
                      <span
                        style={{
                          textDecoration: mat.recebido ? "line-through" : "none",
                        }}
                      >
                        {mat.item}
                      </span>
                    </span>
                    <span className={`tag ${mat.recebido ? "tag-pine" : "tag-amber"}`}>
                      {mat.recebido ? "Recebido ✓" : `SLA ${mat.prazo_dias}d`}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {dealAtivo.estado === "financiado" && (
              <div>
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() =>
                    onAcaoCard(dealAtivo.id, { acao: "iniciar_construcao" })
                  }
                  className="btn btn-primary"
                >
                  ▶ Aceitar Card & Marcar Em Construção
                </button>
              </div>
            )}
          </div>
        )}

        {subAba === "escopo" && card && escopo && (
          <div style={{ display: "grid", gap: "20px" }}>
            <div>
              <h2 style={{ fontSize: "16px", marginBottom: "10px" }}>
                Checklist de Entregáveis & Critérios de Aceite (Toque para marcar concluído)
              </h2>
              <div className="clean-list">
                {card.checklist_entregaveis.map((item) => (
                  <label
                    key={item.id}
                    className="row-item"
                    style={{ cursor: "pointer", alignItems: "center" }}
                  >
                    <span style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <input
                        type="checkbox"
                        checked={item.concluido}
                        onChange={() =>
                          onAcaoCard(dealAtivo.id, {
                            acao: "toggle_checklist",
                            itemId: item.id,
                          })
                        }
                      />
                      <span
                        style={{
                          textDecoration: item.concluido ? "line-through" : "none",
                        }}
                      >
                        {item.titulo}
                      </span>
                    </span>
                    <span className="tag tag-neutral">
                      {item.categoria === "entregavel" ? "Entregável" : "QA Aceite"}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="surface-compact" style={{ background: "var(--bg-canvas)" }}>
              <h3 style={{ fontSize: "15px", marginBottom: "8px" }}>
                Muro Anti-Retrabalho: Exclusões Explícitas no Contrato
              </h3>
              <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13.5px", color: "var(--ink-secondary)" }}>
                {escopo.fora_do_escopo.map((f, idx) => (
                  <li key={idx}>{f}</li>
                ))}
              </ul>
              <p className="mono-num" style={{ fontSize: "11.5px", color: "var(--ink-muted)", marginTop: "8px" }}>
                Máx. {escopo.max_revisoes} revisões em {escopo.janela_revisao_dias} dias · Hash SHA-256:{" "}
                {escopo.hash_sha256.slice(0, 20)}...
              </p>
            </div>

            {/* Gerador Automático de Aditivo Fora do Escopo */}
            <div className="surface-compact">
              <h3 style={{ fontSize: "15px" }}>
                Cliente pediu item fora do escopo? Transforme em Aditivo Pix em 1 clique
              </h3>
              <div className="form-grid" style={{ marginTop: "12px" }}>
                <input
                  className="input"
                  placeholder="Ex.: Criar blog extra com 5 artigos otimizados"
                  value={pedidoAditivo}
                  onChange={(e) => setPedidoAditivo(e.target.value)}
                />
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    type="number"
                    min={2}
                    max={40}
                    className="input mono-num"
                    style={{ maxWidth: "110px" }}
                    value={horasAditivo}
                    onChange={(e) => setHorasAditivo(Number(e.target.value))}
                  />
                  <button
                    type="button"
                    disabled={ocupado || !pedidoAditivo.trim()}
                    onClick={async () => {
                      await onAcaoCard(dealAtivo.id, {
                        acao: "criar_aditivo_escopo",
                        pedidoExtraCliente: pedidoAditivo.trim(),
                        horasExtrasEstimadas: horasAditivo,
                      });
                      setPedidoAditivo("");
                    }}
                    className="btn btn-primary"
                  >
                    Orçar & Enviar Pix Aditivo
                  </button>
                </div>
              </div>

              {aditivosDeal.length > 0 && (
                <div className="clean-list" style={{ marginTop: "12px" }}>
                  {aditivosDeal.map((ad) => (
                    <div key={ad.id} className="row-item">
                      <div>
                        <strong>{ad.pedido_cliente}</strong> ·{" "}
                        <span className="mono-num">{formatBRL(ad.valor_aditivo_brl)}</span>
                        <div style={{ fontSize: "12px", color: "var(--ink-secondary)" }}>
                          {ad.justificativa_fora_escopo}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <span
                          className={`tag ${
                            ad.status === "pago_aprovado" ? "tag-pine" : "tag-amber"
                          }`}
                        >
                          {ad.status}
                        </span>
                        {ad.pagamento_id && ad.status !== "pago_aprovado" && (
                          <Link
                            href={`/pagar/${ad.pagamento_id}`}
                            className="btn btn-sm"
                          >
                            Link Pix
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {subAba === "prototipo" && (
          <div style={{ display: "grid", gap: "16px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <div>
                <h2 style={{ fontSize: "17px" }}>
                  Fundação Inicial Aprovada pelo Cliente (Zero Tela em Branco)
                </h2>
                <p style={{ fontSize: "13.5px", color: "var(--ink-secondary)" }}>
                  Baixe o manifesto técnico + HTML base já personalizado com as cores e textos
                  de {lead?.empresa}.
                </p>
              </div>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                {prototipo && (
                  <Link
                    href={`/preview/${prototipo.slug_publico}`}
                    className="btn"
                  >
                    Abrir Prévia em Tela Cheia ↗
                  </Link>
                )}
                <a
                  href={`/api/deals/${dealAtivo.id}/starter-kit`}
                  className="btn btn-primary"
                >
                  ⬇ Baixar Pacote Inicial (.json)
                </a>
              </div>
            </div>

            {prototipo && (
              <div
                className="surface-compact"
                dangerouslySetInnerHTML={{ __html: prototipo.html_preview }}
              />
            )}
          </div>
        )}

        {subAba === "roadmap" && card && (
          <div style={{ display: "grid", gap: "18px" }}>
            <p style={{ fontSize: "13.5px", color: "var(--ink-secondary)" }}>
              <strong>Notas de Arquitetura:</strong> {card.notas_arquitetura}
            </p>

            <div className="clean-list">
              {card.roadmap_construcao.map((etapa, idx) => (
                <label
                  key={idx}
                  className="row-item"
                  style={{ cursor: "pointer", alignItems: "center" }}
                >
                  <div style={{ display: "flex", gap: "12px", alignItems: "flex-start" }}>
                    <input
                      type="checkbox"
                      checked={etapa.concluida}
                      onChange={() =>
                        onAcaoCard(dealAtivo.id, {
                          acao: "toggle_roadmap",
                          indice: idx,
                        })
                      }
                      style={{ marginTop: "4px" }}
                    />
                    <div>
                      <strong>
                        {etapa.dia} — {etapa.titulo}
                      </strong>
                      <div style={{ fontSize: "13px", color: "var(--ink-secondary)" }}>
                        {etapa.detalhe}
                      </div>
                    </div>
                  </div>
                  <span className="mono-num tag tag-neutral">{etapa.horas}h</span>
                </label>
              ))}
            </div>

            <div
              className="surface-compact"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <div>
                <strong>Calibragem de Velocidade Real:</strong>{" "}
                <span className="mono-num">
                  Estimado {dealAtivo.horas_estimadas}h · Real registrado:{" "}
                  {dealAtivo.horas_reais ?? 0}h
                </span>
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <input
                  type="number"
                  step="0.5"
                  placeholder="Horas gastas"
                  className="input mono-num"
                  style={{ width: "130px" }}
                  value={horasReaisInput}
                  onChange={(e) => setHorasReaisInput(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() =>
                    onAcaoCard(dealAtivo.id, {
                      acao: "registrar_horas",
                      horasReais: Number(horasReaisInput || dealAtivo.horas_estimadas),
                    })
                  }
                  className="btn btn-sm"
                >
                  Salvar Horas
                </button>
              </div>
            </div>
          </div>
        )}

        {subAba === "entrega" && (
          <div style={{ display: "grid", gap: "18px" }}>
            <div className="surface-compact" style={{ background: "var(--bg-canvas)" }}>
              <h2 style={{ fontSize: "18px" }}>
                Fluxo &quot;Entrego, Recebo e Já Era&quot; (Cofre de Entregas Protegido)
              </h2>
              <p style={{ fontSize: "14px", color: "var(--ink-secondary)", marginTop: "6px" }}>
                Ao clicar abaixo, o Gerente de Produção empacota o código final, publica uma
                prévia homologada com marca d&apos;água para {lead?.empresa} e envia a cobrança Pix
                do saldo restante ({formatBRL(dealAtivo.valor_saldo_brl)}). Os arquivos-fonte e
                a Cessão de Direitos Autorais só são liberados automaticamente quando o Pix do
                saldo compensa.
              </p>

              <div
                style={{
                  marginTop: "18px",
                  display: "flex",
                  gap: "10px",
                  flexWrap: "wrap",
                }}
              >
                {dealAtivo.estado !== "entregue_previa" &&
                  dealAtivo.estado !== "pago_final" &&
                  dealAtivo.estado !== "encerrado" && (
                    <button
                      id="btn-entregar-encerrar"
                      type="button"
                      disabled={ocupado}
                      onClick={() =>
                        onAcaoCard(dealAtivo.id, { acao: "entregar_cobrar_saldo" })
                      }
                      className="btn btn-primary"
                    >
                      📤 Publicar Prévia Protegida & Emitir Pix do Saldo (
                      {formatBRL(dealAtivo.valor_saldo_brl)})
                    </button>
                  )}

                {card?.url_entrega_previa && (
                  <Link href={card.url_entrega_previa} className="btn">
                    Abrir Cofre de Entrega do Cliente ↗
                  </Link>
                )}

                {pagSaldo && pagSaldo.status !== "confirmado" && (
                  <Link
                    href={`/pagar/${pagSaldo.id}`}
                    className="btn btn-primary"
                  >
                    Abrir Link Pix do Saldo ({formatBRL(pagSaldo.valor_brl)}) →
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
