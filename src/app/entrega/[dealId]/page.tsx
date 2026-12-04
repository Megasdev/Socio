import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";
import { formatBRL } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cofre de Entregas & Homologação Final",
};

export default async function CofreEntregaClientePage(props: {
  params: Promise<{ dealId: string }>;
}) {
  const { dealId } = await props.params;
  const estado = obterEstadoCompletoWorkspace();
  const deal = estado.deals.find((d) => d.id === dealId);
  if (!deal) notFound();

  const lead = estado.leads.find((l) => l.id === deal.lead_id);
  const card = estado.cards.find((c) => c.deal_id === deal.id);
  const prototipo = estado.prototipos.find((p) => p.deal_id === deal.id);
  const pagSaldo = estado.pagamentos.find(
    (p) => p.deal_id === deal.id && p.tipo === "saldo"
  );

  if (!lead || !card) notFound();

  const saldoQuitado =
    deal.estado === "pago_final" ||
    deal.estado === "encerrado" ||
    pagSaldo?.status === "confirmado";

  return (
    <div>
      {!saldoQuitado && (
        <div className="watermark-ribbon">
          HOMOLOGAÇÃO COM PROTEÇÃO ATIVA · PACOTE FINAL E DIREITOS AUTORAIS BLOQUEADOS
          ATÉ COMPENSAÇÃO DO SALDO PIX ({formatBRL(deal.valor_saldo_brl)})
        </div>
      )}

      <main className="portal-container">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "20px",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div>
            <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--ink-muted)" }}>
              COFRE DE ENTREGAS · {lead.empresa.toUpperCase()}
            </span>
            <h1 style={{ fontSize: "24px", marginTop: "4px" }}>{deal.titulo}</h1>
          </div>
          <Link href="/?aba=projetos" className="btn btn-sm">
            ← Voltar aos Cards de Projeto
          </Link>
        </div>

        {!saldoQuitado ? (
          <section className="surface" style={{ marginBottom: "24px" }}>
            <span className="tag tag-amber">
              🔒 Aguardando Saldo Final ({formatBRL(deal.valor_saldo_brl)})
            </span>
            <h2 style={{ fontSize: "20px", marginTop: "12px" }}>
              Sua entrega está concluída e pronta para liberação definitiva
            </h2>
            <p
              style={{
                fontSize: "14px",
                color: "var(--ink-secondary)",
                marginTop: "6px",
              }}
            >
              Revise abaixo a prévia homologada e o checklist completo de aceite. Assim que
              o saldo final via Pix compensa, este cofre libera automaticamente o
              código-fonte limpo sem marca d&apos;água, acessos administrativos e o
              Certificado de Cessão de Direitos.
            </p>

            {pagSaldo && (
              <div style={{ marginTop: "18px" }}>
                <Link
                  id="btn-quitar-saldo-pix"
                  href={`/pagar/${pagSaldo.id}`}
                  className="btn btn-primary"
                >
                  Pagar Saldo Final via Pix ({formatBRL(pagSaldo.valor_brl)}) & Liberar
                  Arquivos →
                </Link>
              </div>
            )}
          </section>
        ) : (
          <section className="surface" style={{ marginBottom: "24px" }}>
            <span className="tag tag-pine">
              ✓ 100% Quitado · Cofre Desbloqueado Permanentemente
            </span>
            <h2 style={{ fontSize: "20px", marginTop: "12px" }}>
              Pacote Final Liberado & Propriedade Intelectual Transferida
            </h2>
            <p
              style={{
                fontSize: "14px",
                color: "var(--ink-secondary)",
                marginTop: "6px",
              }}
            >
              {card.pacote_final_conteudo?.instrucoes_acesso}
            </p>

            <hr className="divider" />

            <h3 style={{ fontSize: "16px", marginBottom: "12px" }}>
              Arquivos Finais Sem Marca d&apos;Água
            </h3>
            <div className="clean-list">
              {(card.pacote_final_conteudo?.arquivos ?? []).map((arq, idx) => (
                <details key={idx} className="surface-compact">
                  <summary style={{ cursor: "pointer", fontWeight: 600 }}>
                    {arq.nome} —{" "}
                    <span style={{ fontWeight: 400, color: "var(--ink-secondary)" }}>
                      {arq.descricao}
                    </span>
                  </summary>
                  <pre
                    className="mono-num"
                    style={{
                      marginTop: "12px",
                      padding: "12px",
                      background: "var(--bg-canvas)",
                      borderRadius: "8px",
                      overflowX: "auto",
                      fontSize: "12px",
                    }}
                  >
                    {arq.conteudo}
                  </pre>
                </details>
              ))}
            </div>

            <div
              className="surface-compact"
              style={{ marginTop: "18px", background: "var(--brand-pine-tint)" }}
            >
              <strong style={{ fontSize: "13px", color: "var(--brand-pine)" }}>
                Documento Oficial Emitido
              </strong>
              <p style={{ fontSize: "13px", marginTop: "6px" }}>
                {card.pacote_final_conteudo?.certificado_cessao_pi}
              </p>
            </div>
          </section>
        )}

        <section className="surface">
          <h2 style={{ fontSize: "17px", marginBottom: "14px" }}>
            Prévia Visual do Entregável Homologado
          </h2>
          {prototipo && (
            <div dangerouslySetInnerHTML={{ __html: prototipo.html_preview }} />
          )}
        </section>
      </main>
    </div>
  );
}
