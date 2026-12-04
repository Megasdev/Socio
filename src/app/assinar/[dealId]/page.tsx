import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";
import { formatBRL } from "@/lib/format";
import { ClientAssinaturaForm } from "./ClientAssinaturaForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Termo de Escopo e Entrega Blindado",
};

export default async function AssinarEscopoPage(props: {
  params: Promise<{ dealId: string }>;
}) {
  const { dealId } = await props.params;
  const estado = obterEstadoCompletoWorkspace();
  const deal = estado.deals.find((d) => d.id === dealId);
  if (!deal) notFound();

  const lead = estado.leads.find((l) => l.id === deal.lead_id);
  const escopo = estado.escopos.find((e) => e.deal_id === deal.id);
  const assinatura = estado.assinaturas.find((a) => a.deal_id === deal.id);
  const pagSinal = estado.pagamentos.find(
    (p) => p.deal_id === deal.id && p.tipo === "sinal"
  );

  if (!lead || !escopo) notFound();

  return (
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
            TERMO DIGITAL DE ESCOPO E ENTREGA · VERSÃO v{escopo.versao}
          </span>
          <h1 style={{ fontSize: "24px", marginTop: "4px" }}>{deal.titulo}</h1>
        </div>
        <Link href={`/proposta/${deal.id}`} className="btn btn-sm">
          ← Voltar à Proposta
        </Link>
      </div>

      <article className="surface">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div>
            <strong>CONTRATADA:</strong> {estado.workspace.nome_marca} (
            {estado.workspace.nome_fundador})
            <br />
            <strong>CONTRATANTE:</strong> {lead.empresa} ({lead.nome_contato} ·{" "}
            {lead.cnpj || "CNPJ em cadastro"})
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="mono-num" style={{ fontSize: "20px", fontWeight: 700 }}>
              Total: {formatBRL(deal.valor_total_brl)}
            </div>
            <div style={{ fontSize: "12.5px", color: "var(--ink-secondary)" }}>
              Sinal Pix: {formatBRL(deal.valor_sinal_brl)} · Saldo Entrega:{" "}
              {formatBRL(deal.valor_saldo_brl)}
            </div>
          </div>
        </div>

        <hr className="divider" />

        <h2 style={{ fontSize: "16px", marginBottom: "8px" }}>
          1. Entregáveis Exatos Contratados (Auditado pelo Validador de Escopo)
        </h2>
        <ul style={{ paddingLeft: "20px", marginBottom: "18px", fontSize: "14px" }}>
          {escopo.entregaveis.map((item, idx) => (
            <li key={idx} style={{ marginBottom: "6px" }}>
              {item}
            </li>
          ))}
        </ul>

        <h2 style={{ fontSize: "16px", marginBottom: "8px" }}>
          2. Fora do Escopo (Exclusões Explícitas Anti-Retrabalho)
        </h2>
        <ul
          style={{
            paddingLeft: "20px",
            marginBottom: "18px",
            fontSize: "14px",
            color: "var(--ink-secondary)",
          }}
        >
          {escopo.fora_do_escopo.map((item, idx) => (
            <li key={idx} style={{ marginBottom: "5px" }}>
              {item}
            </li>
          ))}
        </ul>

        <h2 style={{ fontSize: "16px", marginBottom: "8px" }}>
          3. Insumos da CONTRATANTE & Critérios Objetivos de Aceite
        </h2>
        <ul style={{ paddingLeft: "20px", marginBottom: "18px", fontSize: "14px" }}>
          {escopo.criterios_aceite.map((item, idx) => (
            <li key={idx} style={{ marginBottom: "5px" }}>
              {item}
            </li>
          ))}
        </ul>

        <div className="surface-compact" style={{ background: "var(--bg-subtle)" }}>
          <p style={{ fontSize: "13px" }}>
            <strong>Regra de Revisões & Aceite Tácito:</strong> estão incluídas até{" "}
            <strong>{escopo.max_revisoes} rodadas</strong> de ajustes menores solicitadas
            em até <strong>{escopo.janela_revisao_dias} dias corridos</strong> após a
            entrega da prévia. Ausência de manifestação em{" "}
            <strong>{escopo.aceite_tacito_dias} dias corridos</strong> caracteriza aceite
            tácito integral.
          </p>
          <p style={{ fontSize: "13px", marginTop: "8px" }}>
            <strong>Propriedade Intelectual:</strong> {escopo.clausula_pi}
          </p>
          <p
            className="mono-num"
            style={{ fontSize: "11.5px", color: "var(--ink-muted)", marginTop: "10px" }}
          >
            Integridade Criptográfica SHA-256: {escopo.hash_sha256}
          </p>
        </div>
      </article>

      <ClientAssinaturaForm
        dealId={deal.id}
        nomePadrao={lead.nome_contato}
        documentoPadrao={lead.cnpj || "12.345.678/0001-99"}
        emailPadrao={lead.email_corporativo || "contato@empresa.com.br"}
        jaAssinado={assinatura?.status === "assinado"}
        pagamentoSinalId={pagSinal?.id}
      />
    </main>
  );
}
