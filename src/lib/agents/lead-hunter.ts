import type { Lead, Oferta, Workspace } from "@/lib/types";

interface PerfilLeadMercadoBR {
  nome_contato: string;
  cargo: string;
  empresa: string;
  cnpj: string;
  cidade_uf: string;
  nicho_chave: string;
  fonte: Lead["fonte"];
  canal_primario: Lead["canal_primario"];
  handle_social: string;
  email_corporativo: string;
  telefone_whatsapp: string;
  website_atual: string | null;
  evidencias_dor: string[];
  dossie_resumo: string;
  impacto_mensal_estimado_brl: number;
  orcamento_estimado_brl: number;
  score_dor: number;
  score_capacidade_pagamento: number;
  base_legal_lgpd: Lead["base_legal_lgpd"];
  opt_in_confirmado: boolean;
  eh_ruido?: boolean;
  motivo_ruido?: string;
}

const POOL_MERCADO_BR: PerfilLeadMercadoBR[] = [
  {
    nome_contato: "Mariana Vasconcelos",
    cargo: "Fisioterapeuta & Sócia-Fundadora",
    empresa: "Studio Equilíbrio & Core Pilates",
    cnpj: "41.892.310/0001-54",
    cidade_uf: "Florianópolis, SC",
    nicho_chave: "Pilates",
    fonte: "inbound_whatsapp",
    canal_primario: "whatsapp",
    handle_social: "@equilibriocore.floripa",
    email_corporativo: "contato@equilibriocore.com.br",
    telefone_whatsapp: "+5548998124410",
    website_atual: null,
    evidencias_dor: [
      "Clicou no link wa.me após receber diagnóstico por e-mail corporativo",
      "9 comentários 'qual valor da experimental?' sem resposta nos últimos 14 dias",
      "Duas turmas das 15h e 16h operando com apenas 35% de ocupação",
    ],
    dossie_resumo:
      "Estúdio bem avaliado (4,9★, 74 avaliações no Google Maps), sem site próprio e perdendo agendamentos vespertinos por falta de resposta rápida.",
    impacto_mensal_estimado_brl: 4600,
    orcamento_estimado_brl: 3200,
    score_dor: 91,
    score_capacidade_pagamento: 86,
    base_legal_lgpd: "consentimento_inbound",
    opt_in_confirmado: true,
  },
  {
    nome_contato: "Dra. Helena Monteiro",
    cargo: "Diretora Clínica",
    empresa: "Instituto Lumina Odontologia Digital",
    cnpj: "33.741.908/0001-19",
    cidade_uf: "Porto Alegre, RS",
    nicho_chave: "Odontológicas",
    fonte: "email_b2b",
    canal_primario: "email",
    handle_social: "@luminaodonto.poa",
    email_corporativo: "diretoria@luminaodonto.com.br",
    telefone_whatsapp: "+5551997418820",
    website_atual: "https://luminaodonto-antigo.com.br",
    evidencias_dor: [
      "Site institucional antigo sem SSL válido no subdomínio de agendamento",
      "Anúncios ativos na Biblioteca de Anúncios da Meta jogando para formulário lento",
      "Relato público em vaga de recepcionista citando alto volume de remarcações",
    ],
    dossie_resumo:
      "Clínica de médio porte investindo em tráfego pago, mas desperdiçando leads em formulário quebrado e faltas em avaliações de implante/lentes.",
    impacto_mensal_estimado_brl: 9500,
    orcamento_estimado_brl: 5800,
    score_dor: 94,
    score_capacidade_pagamento: 92,
    base_legal_lgpd: "legitimo_interesse_b2b",
    opt_in_confirmado: false,
  },
  {
    nome_contato: "Henrique Bastos",
    cargo: "Sócio Comercial",
    empresa: "Bastos & Nogueira Inteligência Contábil",
    cnpj: "27.104.552/0001-80",
    cidade_uf: "Ribeirão Preto, SP",
    nicho_chave: "Contábeis",
    fonte: "plataforma_freela",
    canal_primario: "linkedin",
    handle_social: "linkedin.com/in/henriquebastos-contabil",
    email_corporativo: "henrique@bastosnogueira.cnt.br",
    telefone_whatsapp: "+5516996031190",
    website_atual: "https://bastosnogueira.cnt.br",
    evidencias_dor: [
      "Publicou busca por especialista para modernizar apresentação comercial B2B",
      "Foco em empresas médicas e clínicas migrando do Simples para Lucro Presumido",
    ],
    dossie_resumo:
      "Escritório contábil com 45 clientes B2B buscando material executivo + simulador tributário para dobrar conversão em reuniões de diagnóstico.",
    impacto_mensal_estimado_brl: 7200,
    orcamento_estimado_brl: 4000,
    score_dor: 88,
    score_capacidade_pagamento: 89,
    base_legal_lgpd: "legitimo_interesse_b2b",
    opt_in_confirmado: false,
  },
  {
    nome_contato: "Lucas Mendonça",
    cargo: "Proprietário",
    empresa: "Drop Fácil Variedades",
    cnpj: "52.001.119/0001-02",
    cidade_uf: "Goiânia, GO",
    nicho_chave: "Ruido",
    fonte: "inbound_instagram",
    canal_primario: "instagram",
    handle_social: "@dropfacil.gy",
    email_corporativo: "contato@dropfacil.com",
    telefone_whatsapp: "+5562984110022",
    website_atual: null,
    evidencias_dor: ["Pediu 'sistema igual Mercado Livre' por R$ 250 sem prazo"],
    dossie_resumo:
      "Pechincheiro / escopo incompatível com piso mínimo do workspace.",
    impacto_mensal_estimado_brl: 400,
    orcamento_estimado_brl: 250,
    score_dor: 30,
    score_capacidade_pagamento: 12,
    base_legal_lgpd: "consentimento_inbound",
    opt_in_confirmado: true,
    eh_ruido: true,
    motivo_ruido:
      "Filtro Anti-Ruído: orçamento declarado (R$ 250) 83% abaixo do piso mínimo configurado.",
  },
];

/**
 * Agente 2 — Caçador de Leads.
 * Captura leads com evidência pública de dor monetizável, calcula score composto,
 * registra base legal LGPD + data de minimização (90 dias) e filtra ruído automaticamente.
 */
export function cacarNovosLeads(params: {
  workspace: Workspace;
  ofertasAtivas: Oferta[];
  empresasJaMapeadas: string[];
}): Omit<Lead, "id" | "criado_em">[] {
  const { workspace, ofertasAtivas, empresasJaMapeadas } = params;
  const jaSet = new Set(empresasJaMapeadas.map((e) => e.toLowerCase()));

  const expira = new Date();
  expira.setDate(expira.getDate() + 90);
  const expiraIso = expira.toISOString().slice(0, 10);

  const candidatos = POOL_MERCADO_BR.filter((p) => !jaSet.has(p.empresa.toLowerCase()));
  const selecionados =
    candidatos.length > 0
      ? candidatos.slice(0, 2)
      : [
          {
            ...POOL_MERCADO_BR[0],
            empresa: `Studio Movimento Pilates #${empresasJaMapeadas.length + 1}`,
            nome_contato: "Patrícia Alencar",
            cidade_uf: "Joinville, SC",
          },
        ];

  return selecionados.map((item) => {
    const ofertaMatch =
      ofertasAtivas.find((o) =>
        o.nicho.toLowerCase().includes(item.nicho_chave.toLowerCase())
      ) ?? ofertasAtivas[0] ?? null;

    const ehRuido =
      Boolean(item.eh_ruido) ||
      item.orcamento_estimado_brl < workspace.piso_projeto_brl * 0.55;

    const scoreQualificacao = ehRuido
      ? 18
      : Math.round(item.score_dor * 0.55 + item.score_capacidade_pagamento * 0.45);

    return {
      workspace_id: workspace.id,
      oferta_id: ofertaMatch?.id ?? null,
      nome_contato: item.nome_contato,
      cargo: item.cargo,
      empresa: item.empresa,
      cnpj: item.cnpj,
      cidade_uf: item.cidade_uf,
      nicho: ofertaMatch?.nicho ?? "PME Digital",
      fonte: item.fonte,
      canal_primario: item.canal_primario,
      handle_social: item.handle_social,
      email_corporativo: item.email_corporativo,
      telefone_whatsapp: item.telefone_whatsapp,
      website_atual: item.website_atual,
      evidencias_dor: item.evidencias_dor,
      dossie_resumo: item.dossie_resumo,
      impacto_mensal_estimado_brl: item.impacto_mensal_estimado_brl,
      orcamento_estimado_brl: item.orcamento_estimado_brl,
      score_dor: item.score_dor,
      score_capacidade_pagamento: item.score_capacidade_pagamento,
      score_qualificacao: scoreQualificacao,
      base_legal_lgpd: item.base_legal_lgpd,
      opt_in_confirmado: item.opt_in_confirmado,
      status_ruido: ehRuido ? "descartado_silencioso" : "relevante",
      motivo_descarte: ehRuido
        ? item.motivo_ruido ??
          `Orçamento incompatível com o piso mínimo de R$ ${workspace.piso_projeto_brl}.`
        : null,
      expira_anonimizacao_em: expiraIso,
    };
  });
}
