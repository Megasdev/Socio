import { executarAgenteLLM } from "@/lib/ai/llm-gateway";
import { PROMPTS_AGENTES } from "@/lib/agents/prompts";
import { detectarPedidoOptOut } from "@/lib/agents/sentinel";
import { formatBRL } from "@/lib/format";
import {
  QualificacaoSchema,
  type Lead,
  type Oferta,
  type ResultadoQualificacao,
  type Workspace,
} from "@/lib/types";

/**
 * Gera a primeira abordagem consultiva em PT-BR (identificando-se honestamente como assistente de IA).
 */
export function redigirAbordagemInicial(params: {
  workspace: Workspace;
  lead: Lead;
  oferta: Oferta;
  urlPreview?: string;
}): { mensagem: string; urlAcaoExterna: string | null } {
  const { workspace, lead, oferta, urlPreview } = params;
  const primeiroNome = lead.nome_contato.split(" ")[0];
  const evidenciaPrincipal =
    lead.evidencias_dor[0] ?? "oportunidade clara de aumentar conversão digital";

  const textoPreview = urlPreview
    ? ` Já deixei até uma prévia navegável com a identidade de ${lead.empresa} para você ver na prática: ${urlPreview}`
    : "";

  const rodapeOptOut =
    lead.canal_primario === "email"
      ? `\n\n(Se preferir não receber contatos comerciais, basta responder "SAIR" que removo imediatamente.)`
      : "";

  const mensagem = `Oi, ${primeiroNome}! Tudo bem? Sou o assistente comercial de IA de ${workspace.nome_fundador} (${workspace.nome_marca}). Estava analisando ${lead.empresa} em ${lead.cidade_uf} e notei um ponto específico: ${evidenciaPrincipal.toLowerCase()}.${textoPreview}\n\n${oferta.promessa_tangivel}. Faz sentido conversarmos rapidinho sobre como resolver isso ainda nesta quinzena?${rodapeOptOut}`;

  let urlAcaoExterna: string | null = null;
  if (lead.telefone_whatsapp) {
    const foneLimpo = lead.telefone_whatsapp.replace(/\D/g, "");
    urlAcaoExterna = `https://wa.me/${foneLimpo}?text=${encodeURIComponent(mensagem)}`;
  } else if (lead.canal_primario === "linkedin" && lead.handle_social) {
    urlAcaoExterna = `https://${lead.handle_social.replace(/^https?:\/\//, "")}`;
  }

  return { mensagem, urlAcaoExterna };
}

/**
 * Agente 3 — Conversador & Qualificador em PT-BR.
 * Analisa resposta do lead, extrai BANT + Dor em R$, filtra curiosos/pechincheiros
 * e decide entre descartar em silêncio, prototipar, check-in cirúrgico ou proposta.
 */
export async function qualificarConversaLead(params: {
  workspace: Workspace;
  lead: Lead;
  oferta: Oferta;
  ultimaMensagemCliente: string;
  jaTemPrototipo: boolean;
}): Promise<ResultadoQualificacao> {
  const { workspace, lead, oferta, ultimaMensagemCliente, jaTemPrototipo } = params;

  if (detectarPedidoOptOut(ultimaMensagemCliente)) {
    return {
      dor_confirmada: "Solicitou descadastro (opt-out LGPD)",
      impacto_mensal_brl: 0,
      orcamento_declarado_brl: 0,
      urgencia: "baixa",
      decisor_confirmado: false,
      score_qualificacao: 0,
      proxima_acao: "descartar_silencioso",
      resposta_ptbr:
        "Perfeito! Já registrei sua solicitação e não enviaremos novas mensagens. Sucesso por aí!",
      motivo_decisao: "Opt-out imediato respeitado e adicionado à Lista de Supressão Global.",
    };
  }

  const fallbackDeterministico = (): ResultadoQualificacao => {
    const msgLower = ultimaMensagemCliente.toLowerCase();

    // Detecta pechincha extrema abaixo do piso
    const matchValor = msgLower.match(/r\$\s*(\d+[\.,]?\d*)/i);
    let orcamentoExtraido = lead.orcamento_estimado_brl || oferta.ticket_alvo_brl;
    if (matchValor?.[1]) {
      const num = Number(matchValor[1].replace(/\./g, "").replace(",", "."));
      if (Number.isFinite(num) && num > 50) {
        orcamentoExtraido = num;
      }
    }

    if (
      orcamentoExtraido > 0 &&
      orcamentoExtraido < workspace.piso_projeto_brl * 0.65
    ) {
      return {
        dor_confirmada: lead.dossie_resumo,
        impacto_mensal_brl: lead.impacto_mensal_estimado_brl,
        orcamento_declarado_brl: orcamentoExtraido,
        urgencia: "baixa",
        decisor_confirmado: true,
        score_qualificacao: 22,
        proxima_acao: "descartar_silencioso",
        resposta_ptbr: `Agradeço muito a transparência, ${lead.nome_contato.split(" ")[0]}! Nossos projetos sob medida começam em ${formatBRL(
          workspace.piso_projeto_brl
        )} para garantir entrega completa e suporte. Como fica fora da faixa que você planejou agora, não vou tomar seu tempo — quando fizer sentido no futuro, estaremos à disposição!`,
        motivo_decisao: `Orçamento informado (${formatBRL(
          orcamentoExtraido
        )}) abaixo do piso mínimo (${formatBRL(workspace.piso_projeto_brl)}). Arquivado sem interromper o construtor.`,
      };
    }

    const urgente =
      msgLower.includes("urgente") ||
      msgLower.includes("pra ontem") ||
      msgLower.includes("essa semana") ||
      msgLower.includes("fechar") ||
      msgLower.includes("gostei") ||
      msgLower.includes("quero");

    if (!jaTemPrototipo) {
      return {
        dor_confirmada: lead.dossie_resumo,
        impacto_mensal_brl: Math.max(lead.impacto_mensal_estimado_brl, oferta.ticket_alvo_brl * 1.4),
        orcamento_declarado_brl: orcamentoExtraido,
        urgencia: urgente ? "alta" : "media",
        decisor_confirmado: true,
        score_qualificacao: 84,
        proxima_acao: "gerar_prototipo",
        resposta_ptbr: `Excelente, ${lead.nome_contato.split(" ")[0]}! Para esse cenário em ${lead.empresa}, projetos completos costumam ficar na faixa de ${formatBRL(
          oferta.ticket_min_brl
        )} a ${formatBRL(
          oferta.ticket_alvo_brl
        )} conforme o escopo. Estou gerando agora mesmo uma prévia funcional com a cara de ${lead.empresa} para você validar antes de falarmos de contrato.`,
        motivo_decisao:
          "Dor confirmada e faixa de investimento compatível; acionando Prototipador Rápido para elevar conversão.",
      };
    }

    // Já possui protótipo e demonstrou alto interesse -> Check-in Cirúrgico para alto ticket ou Proposta Direta
    const ticketAltoOuQuente =
      orcamentoExtraido >= workspace.piso_projeto_brl * 1.8 || urgente;

    return {
      dor_confirmada: lead.dossie_resumo,
      impacto_mensal_brl: Math.max(lead.impacto_mensal_estimado_brl, oferta.ticket_alvo_brl * 1.5),
      orcamento_declarado_brl: orcamentoExtraido,
      urgencia: "imediata",
      decisor_confirmado: true,
      score_qualificacao: 93,
      proxima_acao: ticketAltoOuQuente
        ? "solicitar_checkin_cirurgico"
        : "enviar_proposta_escopo",
      resposta_ptbr: `Que ótimo que curtiu a prévia, ${lead.nome_contato.split(" ")[0]}! Já estruturei os 3 pacotes com escopo blindado, prazo fechado e pagamento dividido via Pix (${workspace.percentual_sinal_padrao}% de sinal + saldo só na entrega). Vou confirmar a agenda de produção com ${workspace.nome_fundador} e já te envio o link oficial da proposta.`,
      motivo_decisao:
        "Lead quente validou protótipo e tem orçamento aprovado; disparando Check-in Cirúrgico de 1 toque.",
    };
  };

  const resultado = await executarAgenteLLM({
    agente: "ConversadorQualificador",
    systemPrompt: PROMPTS_AGENTES.conversadorQualificador,
    userPrompt: JSON.stringify({
      empresa: lead.empresa,
      contato: lead.nome_contato,
      oferta: oferta.titulo,
      pisoBrl: workspace.piso_projeto_brl,
      ticketAlvoBrl: oferta.ticket_alvo_brl,
      jaTemPrototipo,
      ultimaMensagemCliente,
    }),
    schema: QualificacaoSchema,
    fallback: fallbackDeterministico,
  });

  return resultado.dados;
}
