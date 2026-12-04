import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";
import { formatBRL, formatDateTimeBR, gerarQrCodeSvg } from "@/lib/format";
import { ClientPixCheckout } from "./ClientPixCheckout";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pagamento Seguro via Pix — Guardião Financeiro",
};

export default async function PagarPixPage(props: {
  params: Promise<{ pagamentoId: string }>;
}) {
  const { pagamentoId } = await props.params;
  const estado = obterEstadoCompletoWorkspace();
  const pagamento = estado.pagamentos.find((p) => p.id === pagamentoId);
  if (!pagamento) notFound();

  const deal = estado.deals.find((d) => d.id === pagamento.deal_id);
  const lead = estado.leads.find((l) => l.id === deal?.lead_id);
  const qrSvg = await gerarQrCodeSvg(pagamento.pix_copia_cola);

  return (
    <main className="portal-container" style={{ maxWidth: "760px" }}>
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
          <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--ink-muted)" }}>
            CHECKOUT PIX · GUARDIÃO FINANCEIRO ({pagamento.provedor.toUpperCase()})
          </span>
          <h1 style={{ fontSize: "24px", marginTop: "4px" }}>{pagamento.descricao}</h1>
        </div>
        <Link href="/" className="btn btn-sm">
          ← Console do Sócio
        </Link>
      </div>

      <section className="surface">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
            gap: "24px",
            alignItems: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              padding: "18px",
              background: "var(--bg-canvas)",
              border: "1px solid var(--line-soft)",
              borderRadius: "12px",
            }}
          >
            <div dangerouslySetInnerHTML={{ __html: qrSvg }} />
            <span
              className="mono-num"
              style={{ fontSize: "11.5px", color: "var(--ink-muted)", marginTop: "8px" }}
            >
              Ref: {pagamento.cobranca_externa_id}
            </span>
          </div>

          <div>
            <span
              className={`tag ${
                pagamento.status === "confirmado" ? "tag-pine" : "tag-amber"
              }`}
            >
              {pagamento.status === "confirmado"
                ? "✓ Pix Confirmado via Webhook"
                : "⏳ Aguardando Compensação Instantânea"}
            </span>

            <div
              className="mono-num"
              style={{ fontSize: "34px", fontWeight: 700, marginTop: "12px" }}
            >
              {formatBRL(pagamento.valor_brl)}
            </div>

            <p
              style={{
                fontSize: "13.5px",
                color: "var(--ink-secondary)",
                marginTop: "8px",
              }}
            >
              Pagador: <strong>{lead?.empresa}</strong>
              <br />
              Recebedor: <strong>{estado.workspace.nome_marca}</strong> (
              {estado.workspace.chave_pix_recebedor})
              <br />
              Vencimento: {formatDateTimeBR(pagamento.vencimento_em)}
            </p>

            <p
              style={{
                fontSize: "12.5px",
                color: "var(--ink-muted)",
                marginTop: "12px",
              }}
            >
              {pagamento.tipo === "sinal"
                ? "Assim que o banco confirma este Pix, o Guardião Financeiro libera automaticamente o Card de Produção na fila ativa."
                : pagamento.tipo === "saldo"
                  ? "Assim que o saldo compensa, o Cofre de Entregas desbloqueia os arquivos-fonte finais sem marca d'água e emite o Certificado de Cessão de Direitos."
                  : "Aditivo de escopo independente conciliado automaticamente."}
            </p>
          </div>
        </div>

        <ClientPixCheckout
          pagamentoId={pagamento.id}
          cobrancaExternaId={pagamento.cobranca_externa_id}
          dealId={pagamento.deal_id}
          tipo={pagamento.tipo}
          statusInicial={pagamento.status}
          pixCopiaECola={pagamento.pix_copia_cola}
        />
      </section>
    </main>
  );
}
