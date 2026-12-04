import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";
import { getDb } from "@/lib/db";
import { formatDateBR } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Prévia Personalizada — Avaliação Comercial",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function PreviewPrototipoPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const db = getDb();
  db.prepare(
    "UPDATE prototipos SET visualizacoes = visualizacoes + 1 WHERE slug_publico = ?"
  ).run(slug);

  const estado = obterEstadoCompletoWorkspace();
  const prototipo = estado.prototipos.find((p) => p.slug_publico === slug);
  if (!prototipo) notFound();

  const deal = estado.deals.find((d) => d.id === prototipo.deal_id);
  const lead = estado.leads.find((l) => l.id === deal?.lead_id);

  return (
    <div>
      {prototipo.marca_dagua && (
        <div className="watermark-ribbon">
          PRÉVIA EXCLUSIVA PARA AVALIAÇÃO DE {lead?.empresa.toUpperCase()} · DIREITOS
          RESERVADOS A {estado.workspace.nome_marca.toUpperCase()} · EXPIRA EM{" "}
          {formatDateBR(prototipo.expira_em)} · VISUALIZAÇÕES:{" "}
          {prototipo.visualizacoes}
        </div>
      )}

      <main className="portal-container">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            marginBottom: "20px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h1 style={{ fontSize: "20px" }}>{prototipo.titulo}</h1>
            <p style={{ fontSize: "13px", color: "var(--ink-secondary)" }}>
              Qualidade auditada ({prototipo.avaliacao_qualidade.nota}/100) · Código-fonte
              bloqueado até contratação
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Link href="/" className="btn btn-sm">
              ← Voltar ao Console
            </Link>
            {deal && (
              <Link
                href={`/proposta/${deal.id}`}
                id="btn-avancar-proposta"
                className="btn btn-primary"
              >
                Aprovar Prévia & Ver Proposta em R$ →
              </Link>
            )}
          </div>
        </div>

        <div
          className="surface"
          dangerouslySetInnerHTML={{ __html: prototipo.html_preview }}
        />
      </main>
    </div>
  );
}
