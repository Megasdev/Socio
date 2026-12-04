import { sha256Hex } from "@/lib/format";
import type {
  Escopo,
  Lead,
  Oferta,
  OpcaoPacoteProposta,
  Proposta,
  Workspace,
} from "@/lib/types";

export interface ResultadoValidacaoEscopo {
  aprovado: boolean;
  alertas: string[];
  entregaveisCorrigidos: string[];
  criteriosCorrigidos: string[];
}

const PADROES_AMBIGUOS: { regex: RegExp; motivo: string; correcao: string }[] = [
  {
    regex: /\b(algumas|v[aá]rias|diversas)\s+(p[aá]ginas|telas|se[cç][oõ]es)\b/i,
    motivo: "Quantidade indefinida de páginas/telas abre brecha para escopo infinito.",
    correcao: "quantidade exata de até 6 seções/telas especificadas",
  },
  {
    regex: /\b(ajustes|revis[oõ]es|altera[cç][oõ]es)\s+(ilimitad[ao]s|sem limite|at[eé] gostar)\b/i,
    motivo: "Revisões ilimitadas destroem margem e prazo.",
    correcao: "máximo de 2 rodadas de ajustes menores em até 7 dias corridos",
  },
  {
    regex: /\b(integra[cç][oõ]es diversas|qualquer sistema|etc\.?)\b/i,
    motivo: "Termo aberto ('integrações diversas' / 'etc.') gera exigências não precificadas.",
    correcao: "integração exclusiva via webhook/API documentada listada neste termo",
  },
  {
    regex: /\b(site moderno|layout bonito|design incr[ií]vel)\b/i,
    motivo: "Adjetivo subjetivo sem critério de aceite objetivo.",
    correcao: "interface responsiva aprovada sobre o protótipo inicial com carregamento < 3s em 4G",
  },
];

/**
 * Validador "Advogado do Diabo" — caça termos vagos e blinda cada entregável.
 */
export function validarEscopoAdvogadoDoDiabo(params: {
  entregaveis: string[];
  criteriosAceite: string[];
}): ResultadoValidacaoEscopo {
  const alertas: string[] = [];

  const corrigirLinha = (linha: string): string => {
    let atual = linha;
    for (const regra of PADROES_AMBIGUOS) {
      if (regra.regex.test(atual)) {
        alertas.push(`Ambiguidade corrigida ("${linha}"): ${regra.motivo}`);
        atual = atual.replace(regra.regex, regra.correcao);
      }
    }
    return atual;
  };

  const entregaveisCorrigidos = params.entregaveis.map(corrigirLinha);
  const criteriosCorrigidos = params.criteriosAceite.map(corrigirLinha);

  return {
    aprovado: true,
    alertas,
    entregaveisCorrigidos,
    criteriosCorrigidos,
  };
}

/**
 * Arquiteto de Preço por Valor & Blindagem de Escopo (Agente 5).
 */
export function gerarPropostaEEscopoBlindado(params: {
  workspace: Workspace;
  lead: Lead;
  oferta: Oferta;
  dealId: string;
  pacoteSelecionado?: "bom" | "melhor" | "ideal";
  descontoExtraPct?: number;
  versaoEscopo?: number;
}): {
  proposta: Omit<Proposta, "id" | "criado_em">;
  escopo: Omit<Escopo, "id" | "criado_em">;
  valorEscolhidoBrl: number;
  prazoDiasUteis: number;
} {
  const { workspace, lead, oferta, dealId } = params;
  const pacoteEscolhido = params.pacoteSelecionado ?? "melhor";
  const versao = params.versaoEscopo ?? 1;

  // 1. Cálculo de valor gerado ao cliente em 12 meses
  const valorAnualCliente = Math.max(
    lead.impacto_mensal_estimado_brl * 12,
    oferta.ticket_alvo_brl * 8
  );

  // 2. Piso inegociável do construtor (horas * custo-hora mínimo * 1.25 fator proteção)
  const pisoCalculado = Math.max(
    workspace.piso_projeto_brl,
    Math.ceil((oferta.horas_estimadas * workspace.custo_hora_minimo_brl * 1.25) / 50) * 50
  );

  // 3. Ancoragem de valor (12% a 18% do ganho anual, respeitando capacidade declarada do lead)
  const ancoraValor = Math.round((valorAnualCliente * 0.14) / 100) * 100;
  const tetoCapacidade =
    lead.orcamento_estimado_brl > 0
      ? Math.max(pisoCalculado, lead.orcamento_estimado_brl * 1.15)
      : oferta.ticket_alvo_brl;

  const precoMelhorBase = Math.max(
    pisoCalculado + 400,
    Math.min(Math.max(ancoraValor, oferta.ticket_alvo_brl), Math.max(tetoCapacidade, oferta.ticket_alvo_brl))
  );
  const precoBom = Math.max(pisoCalculado, Math.round((precoMelhorBase * 0.76) / 50) * 50);
  const precoMelhor = Math.round(precoMelhorBase / 50) * 50;
  const precoIdeal = Math.round((precoMelhorBase * 1.34) / 50) * 50;

  const descAvista = workspace.desconto_avista_max_pct / 100;

  const opcoesPacotes: OpcaoPacoteProposta[] = [
    {
      id: "bom",
      nome: "Pacote Essencial",
      subtitulo: "Entrada rápida focada em destravar conversão imediata",
      valor_brl: precoBom,
      valor_avista_pix_brl: Math.round(precoBom * (1 - descAvista)),
      prazo_dias_uteis: Math.max(3, Math.round(oferta.horas_estimadas / 4)),
      destaque_recomendado: false,
      entregaveis_resumo: [
        `1 ${oferta.titulo} responsivo (mobile e desktop) com até 5 seções`,
        "Integração direta com botão WhatsApp e mensagem pré-preenchida",
        "Publicação em domínio próprio + certificado SSL ativo",
        "1 rodada de ajustes menores em até 7 dias corridos",
      ],
    },
    {
      id: "melhor",
      nome: "Pacote Completo (Recomendado)",
      subtitulo: "Melhor relação custo-retorno para capturar e qualificar demanda",
      valor_brl: precoMelhor,
      valor_avista_pix_brl: Math.round(precoMelhor * (1 - descAvista)),
      prazo_dias_uteis: Math.max(5, Math.round(oferta.horas_estimadas / 2.5)),
      destaque_recomendado: true,
      entregaveis_resumo: [
        `1 ${oferta.titulo} completo com até 6 módulos/seções de alta conversão`,
        "Fluxo interativo de agendamento/qualificação conectado ao WhatsApp",
        "Instalação de Meta Pixel + Google Analytics 4 com eventos de conversão",
        "Painel enxuto de edição dos principais dados (horários/valores/itens)",
        "Até 2 rodadas de ajustes menores em até 7 dias corridos",
      ],
    },
    {
      id: "ideal",
      nome: "Pacote Aceleração Total",
      subtitulo: "Solução completa com cobrança Pix integrada e kit de lançamento",
      valor_brl: precoIdeal,
      valor_avista_pix_brl: Math.round(precoIdeal * (1 - descAvista)),
      prazo_dias_uteis: Math.max(7, Math.round(oferta.horas_estimadas / 2) + 2),
      destaque_recomendado: false,
      entregaveis_resumo: [
        "Tudo do Pacote Completo",
        "Checkout/pré-reserva com cobrança Pix automática integrada",
        "Roteiro + peça criativa vertical de 30s para lançamento no Instagram/Reels",
        "Guia em vídeo de 5 minutos para operação da equipe",
      ],
    },
  ];

  const opcaoAtiva =
    opcoesPacotes.find((o) => o.id === pacoteEscolhido) ?? opcoesPacotes[1];

  const descontoAplicado = Math.min(
    params.descontoExtraPct ?? 0,
    workspace.desconto_avista_max_pct
  );
  const valorFinal = Math.round(opcaoAtiva.valor_brl * (1 - descontoAplicado / 100));

  const entregaveisBrutos = [
    ...opcaoAtiva.entregaveis_resumo,
    `Código-fonte / arquivos editáveis finais liberados após quitação integral de R$ ${valorFinal.toFixed(2)}`,
  ];

  const criteriosBrutos = [
    "Renderização responsiva sem quebra de layout em telas de 360px (celular) a 1440px (desktop)",
    "Tempo de carregamento inicial inferior a 3,0 segundos em conexão 4G padrão",
    "Disparo comprovado do fluxo principal (agendamento/contato/simulação) do início ao fim",
    "Ausência total de textos provisórios e fidelidade à identidade visual enviada pela CONTRATANTE",
  ];

  const validacao = validarEscopoAdvogadoDoDiabo({
    entregaveis: entregaveisBrutos,
    criteriosAceite: criteriosBrutos,
  });

  const foraDoEscopo = [
    "Criação de logotipo do zero ou manual completo de identidade visual",
    "Produção presencial de fotos ou captação externa de vídeo",
    "Gestão mensal de tráfego pago (Meta Ads / Google Ads) ou social media recorrente",
    "Custos de terceiros como registro de domínio (.com.br), hospedagem paga ou taxas de API",
    "Integrações com ERPs legados não listados explicitamente nos entregáveis acima",
    "Páginas, telas ou módulos extras além das quantidades numéricas travadas neste Termo",
  ];

  const clienteFornece = [
    "Logotipo em alta resolução (PNG/SVG) e paleta de cores atual em até 3 dias úteis",
    "Fotos reais do negócio/equipe/produtos (até 12 arquivos) e informações comerciais validadas",
    "Acesso ao registro de domínio (Registro.br ou equivalente) para apontamento DNS final",
  ];

  const clausulaPi =
    `A titularidade e os direitos patrimoniais sobre os entregáveis customizados serão integralmente cedidos à CONTRATANTE (${lead.empresa}) mediante confirmação bancária de 100% do valor contratado (Sinal de ${workspace.percentual_sinal_padrao}% + Saldo de ${100 - workspace.percentual_sinal_padrao}%). Até a quitação do saldo final, os artefatos permanecem sob licença temporária de visualização com proteção de prévia.`;

  const payloadHash = JSON.stringify({
    dealId,
    versao,
    empresa: lead.empresa,
    valorFinal,
    entregaveis: validacao.entregaveisCorrigidos,
    foraDoEscopo,
    criterios: validacao.criteriosCorrigidos,
  });

  const hashSha256 = sha256Hex(payloadHash);

  const racionalPrecificacao = `Impacto estimado diagnosticado em ${lead.empresa}: ~R$ ${Math.round(
    valorAnualCliente
  ).toLocaleString("pt-BR")}/ano recuperáveis. Preço ancorado em ${(
    (precoMelhor / valorAnualCliente) *
    100
  ).toFixed(1)}% do retorno anual estimado (ROI projetado > ${Math.max(
    3,
    Math.round(valorAnualCliente / precoMelhor)
  )}x no 1º ano), respeitando piso técnico de R$ ${pisoCalculado.toLocaleString("pt-BR")}.`;

  return {
    proposta: {
      workspace_id: workspace.id,
      deal_id: dealId,
      valor_anual_cliente_brl: valorAnualCliente,
      racional_precificacao: racionalPrecificacao,
      opcoes_pacotes: opcoesPacotes,
      validade_dias: 5,
    },
    escopo: {
      workspace_id: workspace.id,
      deal_id: dealId,
      versao,
      resumo_objetivo: `Desenvolvimento e entrega fechada de "${oferta.titulo}" para ${lead.empresa} (${lead.cidade_uf}), conforme pacote ${opcaoAtiva.nome}.`,
      entregaveis: validacao.entregaveisCorrigidos,
      requisitos_funcionais: [
        "Interface 100% em Português Brasileiro (PT-BR) adaptada à marca da CONTRATANTE",
        "Fluxo de conversão conectado ao WhatsApp oficial da empresa com rastreio de origem",
        "Estrutura otimizada para SEO local (meta tags, OpenGraph e velocidade mobile)",
      ],
      formato_entrega:
        "Publicação em domínio da CONTRATANTE + pacote digital completo no Cofre de Entregas (código-fonte/arquivos + guia rápido de operação).",
      fora_do_escopo: foraDoEscopo,
      cliente_fornece: clienteFornece,
      criterios_aceite: validacao.criteriosCorrigidos,
      max_revisoes: 2,
      janela_revisao_dias: 7,
      aceite_tacito_dias: 5,
      clausula_pi: clausulaPi,
      validado_advogado_diabo: validacao.aprovado,
      alertas_validador: validacao.alertas,
      hash_sha256: hashSha256,
    },
    valorEscolhidoBrl: valorFinal,
    prazoDiasUteis: opcaoAtiva.prazo_dias_uteis,
  };
}

/**
 * Calcula Aditivo de Escopo automático quando o cliente pede item fora do escopo contratado.
 */
export function calcularAditivoForaDeEscopo(params: {
  workspace: Workspace;
  escopoAtual: Escopo;
  pedidoCliente: string;
  horasExtrasEstimadas?: number;
}): {
  justificativa: string;
  valorAditivoBrl: number;
  prazoExtraDias: number;
} {
  const horas = params.horasExtrasEstimadas ?? 5;
  const valorBruto = Math.max(
    450,
    Math.ceil((horas * params.workspace.custo_hora_minimo_brl * 1.35) / 50) * 50
  );
  const prazoExtra = Math.max(1, Math.ceil(horas / 4));

  return {
    justificativa: `Item "${params.pedidoCliente}" não consta nos ${params.escopoAtual.entregaveis.length} entregáveis travados no Termo v${params.escopoAtual.versao} (hash ${params.escopoAtual.hash_sha256.slice(
      0,
      10
    )}) e enquadra-se na cláusula de Exclusões Explícitas. Orçado como Aditivo Independente via Pix sem travar o cronograma principal.`,
    valorAditivoBrl: valorBruto,
    prazoExtraDias: prazoExtra,
  };
}
