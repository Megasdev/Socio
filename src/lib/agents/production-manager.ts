import { addBusinessDaysISO, formatBRL, formatDateBR, sha256Hex } from "@/lib/format";
import type {
  CardProjeto,
  Deal,
  Escopo,
  EtapaRoadmap,
  ItemChecklistCard,
  Lead,
  MaterialClienteItem,
  Oferta,
  Prototipo,
  Workspace,
} from "@/lib/types";

export interface StatusCapacidade {
  horasLivresSemana: number;
  horasComprometidas: number;
  horasDisponiveis: number;
  ocupacaoPct: number;
  freioProspeccaoAtivo: boolean;
}

export function calcularCapacidadeAtual(params: {
  workspace: Workspace;
  dealsAtivosProducao: Deal[];
}): StatusCapacidade {
  const horasLivres = params.workspace.horas_livres_semana;
  const horasComprometidas = params.dealsAtivosProducao.reduce(
    (acc, d) => acc + (d.horas_estimadas || 12),
    0
  );
  const horasDisponiveis = Math.max(0, horasLivres - horasComprometidas);
  const ocupacaoPct =
    horasLivres > 0 ? Math.min(100, Math.round((horasComprometidas / horasLivres) * 100)) : 100;

  return {
    horasLivresSemana: horasLivres,
    horasComprometidas,
    horasDisponiveis,
    ocupacaoPct,
    // Aciona freio automático de prospecção quando ocupação passa de 80%
    freioProspeccaoAtivo: ocupacaoPct >= 80,
  };
}

/**
 * Agente 7 — Gerente de Produção.
 * Gera o Card Executivo de Projeto Fechado ("apenas me diga o que construir")
 * assim que o deal supera a trava de financiamento (Termo Assinado + Sinal Pix).
 */
export function construirCardProjetoFechado(params: {
  workspace: Workspace;
  deal: Deal;
  lead: Lead;
  oferta: Oferta | null;
  escopo: Escopo;
  prototipo: Prototipo | null;
  horasFilaAtual: number;
}): {
  card: Omit<CardProjeto, "id" | "criado_em">;
  prazoRealistaDiasUteis: number;
  dataLimiteIso: string;
} {
  const { workspace, deal, lead, oferta, escopo, prototipo, horasFilaAtual } = params;

  const horasDiariasConstrutor = Math.max(2, workspace.horas_livres_semana / 5);
  const diasFila = Math.ceil(horasFilaAtual / horasDiariasConstrutor);
  const diasBuild = Math.max(3, Math.ceil(deal.horas_estimadas / horasDiariasConstrutor));
  const prazoRealistaDiasUteis = Math.max(deal.prazo_dias_uteis, diasFila + diasBuild);
  const dataLimiteIso = addBusinessDaysISO(prazoRealistaDiasUteis).slice(0, 10);

  const checklistEntregaveis: ItemChecklistCard[] = [
    ...escopo.entregaveis.map((titulo, idx) => ({
      id: `ent-${idx + 1}`,
      titulo,
      concluido: false,
      categoria: "entregavel" as const,
    })),
    ...escopo.criterios_aceite.map((titulo, idx) => ({
      id: `qa-${idx + 1}`,
      titulo,
      concluido: false,
      categoria: "qa_aceite" as const,
    })),
  ];

  const hTotal = deal.horas_estimadas || 14;
  const roadmap: EtapaRoadmap[] = [
    {
      dia: "D1",
      titulo: "Setup a partir do Protótipo Aprovado & Identidade",
      horas: Math.max(2, Math.round(hTotal * 0.22)),
      detalhe: `Importar estrutura do protótipo (${prototipo?.slug_publico ?? "base"}), aplicar paleta, tipografia e logotipo de ${lead.empresa}.`,
      concluida: false,
    },
    {
      dia: "D2–D3",
      titulo: "Construção Core & Fluxo de Conversão",
      horas: Math.max(4, Math.round(hTotal * 0.42)),
      detalhe: `Implementar entregáveis centrais de "${oferta?.titulo ?? deal.titulo}" com textos definitivos em PT-BR e integração WhatsApp.`,
      concluida: false,
    },
    {
      dia: "D4",
      titulo: "Rastreamento, Responsividade Mobile & Performance",
      horas: Math.max(2, Math.round(hTotal * 0.21)),
      detalhe: "Configurar eventos de conversão, validar telas 360px–1440px e tempo de resposta < 3s.",
      concluida: false,
    },
    {
      dia: "D5",
      titulo: "Homologação no Checklist Blindado & Publicação de Prévia",
      horas: Math.max(2, Math.round(hTotal * 0.15)),
      detalhe: "Conferir todos os critérios de aceite e acionar 'Entregar & Encerrar' para disparar cobrança do saldo Pix.",
      concluida: false,
    },
  ];

  const materiais: MaterialClienteItem[] = escopo.cliente_fornece.map((item) => ({
    item,
    recebido: false,
    prazo_dias: 3,
  }));

  const notasArquitetura = [
    `Base inicial pronta em /preview/${prototipo?.slug_publico ?? ""} — zero tela em branco.`,
    `Escopo travado sob hash SHA-256 ${escopo.hash_sha256.slice(0, 14)}... (máx. ${escopo.max_revisoes} rodadas de revisão em ${escopo.janela_revisao_dias} dias).`,
    `Qualquer solicitação extra deve ser lançada pelo botão 'Gerar Aditivo Fora do Escopo' antes de executar.`,
  ].join(" ");

  return {
    card: {
      workspace_id: workspace.id,
      deal_id: deal.id,
      perfil_cliente_resumo: `${lead.nome_contato} (${lead.cargo}) · ${lead.empresa} — ${lead.cidade_uf}. Setor: ${lead.nicho}.`,
      dor_diagnosticada: `${lead.dossie_resumo} Impacto estimado: ${formatBRL(
        lead.impacto_mensal_estimado_brl
      )}/mês.`,
      checklist_entregaveis: checklistEntregaveis,
      roadmap_construcao: roadmap,
      notas_arquitetura: notasArquitetura,
      materiais_cliente_status: materiais,
      url_entrega_previa: null,
      pacote_final_conteudo: null,
      entregue_em: null,
      encerrado_em: null,
    },
    prazoRealistaDiasUteis,
    dataLimiteIso,
  };
}

/**
 * Empacota a entrega final protegida no Cofre de Entregas e prepara o Certificado de Cessão de PI.
 */
export function empacotarEntregaFinal(params: {
  workspace: Workspace;
  deal: Deal;
  lead: Lead;
  escopo: Escopo;
  prototipo: Prototipo | null;
}): NonNullable<CardProjeto["pacote_final_conteudo"]> {
  const { workspace, deal, lead, escopo, prototipo } = params;
  const codigoCertificado = sha256Hex(
    `${deal.id}:${escopo.hash_sha256}:${new Date().toISOString()}`
  )
    .slice(0, 16)
    .toUpperCase();

  return {
    resumo_entrega: `Pacote definitivo de "${deal.titulo}" homologado conforme os ${escopo.entregaveis.length} entregáveis do Termo v${escopo.versao}.`,
    arquivos: [
      {
        nome: "index-producao.html",
        descricao: "Código-fonte final limpo, sem marca d'água e pronto para domínio definitivo",
        conteudo: (prototipo?.html_preview ?? "<!-- Entrega Produção -->").replace(
          "Protótipo v1 · Uso Exclusivo para Avaliação Comercial",
          `Versão Oficial de Produção · ${lead.empresa}`
        ),
      },
      {
        nome: "especificacoes-homologadas.json",
        descricao: "Manifesto técnico dos entregáveis, tokens visuais e checklist de aceite",
        conteudo: JSON.stringify(
          {
            projeto: deal.titulo,
            cliente: lead.empresa,
            entregaveis: escopo.entregaveis,
            hashEscopo: escopo.hash_sha256,
            dataEntrega: formatDateBR(new Date().toISOString()),
          },
          null,
          2
        ),
      },
      {
        nome: "guia-operacao-rapida-ptbr.md",
        descricao: "Manual enxuto em Português para a equipe do cliente operar no dia a dia",
        conteudo: `# Guia Rápido — ${lead.empresa}\n\n1. Seu projeto **${deal.titulo}** está pronto para publicação definitiva.\n2. Todos os links de WhatsApp e eventos de conversão foram revisados.\n3. Suporte pós-entrega para ajustes finos válido por ${escopo.janela_revisao_dias} dias corridos (${escopo.max_revisoes} rodadas incluídas).`,
      },
    ],
    instrucoes_acesso: `Apontamento DNS liberado para o domínio de ${lead.empresa}. Chave administrativa e arquivos-fonte desbloqueados permanentemente após confirmação do Saldo Pix.`,
    certificado_cessao_pi: `CERTIFICADO DE QUITAÇÃO E CESSÃO DE DIREITOS PATRIMONIAIS Nº ${codigoCertificado} — Certificamos que ${workspace.nome_marca} (${workspace.nome_fundador}) cede integralmente a ${lead.empresa} (${lead.cnpj ?? "CNPJ em cadastro"}) os direitos patrimoniais sobre os entregáveis do projeto "${deal.titulo}", quitado no valor total de ${formatBRL(
      deal.valor_total_brl
    )}.`,
  };
}
