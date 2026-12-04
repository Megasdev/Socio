import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";
import { formatBRL } from "@/lib/format";
import { ClientPropostaSelector } from "./ClientPropostaSelector";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Proposta Comercial & Escopo Fechado",
};

export default async function PropostaPublicaPage(props: {
  params: Promise<{ dealId: string }>;
}) {
  const { dealId } = await props.params;
  const estado = obterEstadoCompletoWorkspace();
  const deal = estado.deals.find((d) => d.id === dealId);
  if (!deal) notFound();

  const lead = estado.leads.find((l) => l.id === deal.lead_id);
  const proposta = estado.propostas.find((p) => p.deal_id === deal.id);
  const prototipo = estado.prototipos.find((p) => p.deal_id === deal.id);
  if (!proposta || !lead) notFound();

  return (
    <main className="portal-container">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <div>
          <span style={{ fontSize: "12.5px", color: "var(--ink-muted)", fontWeight: 600 }}>
            PROPOSTA COMERCIAL · {estado.workspace.nome_marca.toUpperCase()}
          </span>
          <h1 style={{ fontSize: "26px", marginTop: "4px" }}>
            {deal.titulo}
          </h1>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <Link href="/" className="btn btn-sm">
            ← Console do Sócio
          </Link>
          {prototipo && (
            <Link
              href={`/preview/${prototipo.slug_publico}`}
              className="btn btn-sm"
            >
              Ver Protótipo Navegável
            </Link>
          )}
        </div>
      </div>

      <section className="surface">
        <div className="section-header" style={{ marginBottom: "12px" }}>
          <div>
            <h2 style={{ fontSize: "18px" }}>
              Diagnóstico & Retorno Estimado para {lead.empresa}
            </h2>
            <p className="section-desc">{proposta.racional_precificacao}</p>
          </div>
          <span className="tag tag-pine mono-num">
            Potencial estimado: {formatBRL(proposta.valor_anual_cliente_brl, true)}/ano
          </span>
        </div>
        <p style={{ fontSize: "13.5px", color: "var(--ink-secondary)" }}>
          <strong>Garantia estrutural de entrega:</strong> o projeto só inicia mediante
          Termo de Escopo Blindado assinado digitalmente e divisão justa de pagamento (
          {estado.workspace.percentual_sinal_padrao}% na abertura +{" "}
          {100 - estado.workspace.percentual_sinal_padrao}% somente na entrega homologada).
        </p>
      </section>

      <ClientPropostaSelector
        dealId={deal.id}
        pacoteInicial={deal.pacote_escolhido}
        descontoMaxPct={estado.workspace.desconto_avista_max_pct}
        percentualSinal={estado.workspace.percentual_sinal_padrao}
        opcoes={proposta.opcoes_pacotes}
      />
    </main>
  );
}
