import { NextRequest, NextResponse } from "next/server";
import { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const estado = obterEstadoCompletoWorkspace();
  const deal = estado.deals.find((d) => d.id === id);
  if (!deal) {
    return NextResponse.json({ erro: "Projeto não encontrado" }, { status: 404 });
  }

  const lead = estado.leads.find((l) => l.id === deal.lead_id);
  const escopo = estado.escopos.find((e) => e.deal_id === deal.id);
  const prototipo = estado.prototipos.find((p) => p.deal_id === deal.id);
  const card = estado.cards.find((c) => c.deal_id === deal.id);

  const starterKit = {
    meta: {
      geradoPor: "Sócio Comercial de IA — Pacote Inicial de Construção",
      dealId: deal.id,
      projeto: deal.titulo,
      prazoDiasUteis: deal.prazo_dias_uteis,
      dataLimiteEntrega: deal.data_limite_entrega,
      valorGarantidoBrl: deal.valor_total_brl,
      sinalConfirmadoBrl: deal.valor_sinal_brl,
      saldoNaEntregaBrl: deal.valor_saldo_brl,
    },
    cliente: {
      empresa: lead?.empresa,
      responsavel: lead?.nome_contato,
      cidadeUf: lead?.cidade_uf,
      dorDiagnosticada: lead?.dossie_resumo,
    },
    escopoBlindado: {
      versao: escopo?.versao,
      hashSha256: escopo?.hash_sha256,
      entregaveisExatos: escopo?.entregaveis ?? [],
      exclusoesExplicitas: escopo?.fora_do_escopo ?? [],
      criteriosAceite: escopo?.criterios_aceite ?? [],
      limiteRevisoes: escopo?.max_revisoes,
    },
    roadmapExecucao: card?.roadmap_construcao ?? [],
    prototipoAprovado: {
      slug: prototipo?.slug_publico,
      estrutura: prototipo?.conteudo_estruturado ?? {},
      htmlInicial: prototipo?.html_preview ?? "",
    },
  };

  return new NextResponse(JSON.stringify(starterKit, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="starter-kit-${deal.id}.json"`,
    },
  });
}
