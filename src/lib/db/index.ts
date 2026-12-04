import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { SQLITE_SCHEMA } from "@/lib/db/schema-sqlite";
import { descobrirOfertasPorHabilidades } from "@/lib/agents/niche-strategist";
import { construirPrototipoRapido } from "@/lib/agents/prototyper";
import { gerarPropostaEEscopoBlindado } from "@/lib/agents/pricing-scope-architect";
import {
  construirCardProjetoFechado,
  empacotarEntregaFinal,
} from "@/lib/agents/production-manager";
import { gerarPixCopiaECola, newId } from "@/lib/format";
import type {
  AditivoEscopo,
  Assinatura,
  Canal,
  CardProjeto,
  Deal,
  Escopo,
  EtapaFluxo,
  ExecucaoAgente,
  Habilidade,
  Lead,
  Mensagem,
  ModoAutonomia,
  Notificacao,
  Oferta,
  Pagamento,
  PoliticaAutonomia,
  Proposta,
  Prototipo,
  TipoCanal,
  Workspace,
} from "@/lib/types";

export const DEFAULT_WORKSPACE_ID = "ws-privado-01";

declare global {
  // eslint-disable-next-line no-var
  var __socioDbInstance: DatabaseSync | undefined;
  // eslint-disable-next-line no-var
  var __socioDbPath: string | undefined;
}

export function getDb(): DatabaseSync {
  const targetPath =
    process.env.SOCIO_DB_PATH ||
    path.join(process.cwd(), "data", "socio.db");

  if (globalThis.__socioDbInstance && globalThis.__socioDbPath === targetPath) {
    return globalThis.__socioDbInstance;
  }

  if (targetPath !== ":memory:") {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  db.exec(SQLITE_SCHEMA);

  globalThis.__socioDbInstance = db;
  globalThis.__socioDbPath = targetPath;

  seedWorkspaceIfNeeded(db);
  return db;
}

export function resetDatabaseForSeed(): void {
  const db = getDb();
  db.exec(`
    DELETE FROM notificacoes;
    DELETE FROM execucoes_agente;
    DELETE FROM aditivos_escopo;
    DELETE FROM cards_projeto;
    DELETE FROM eventos_pagamento;
    DELETE FROM pagamentos;
    DELETE FROM assinaturas;
    DELETE FROM escopos;
    DELETE FROM propostas;
    DELETE FROM prototipos;
    DELETE FROM mensagens;
    DELETE FROM deals;
    DELETE FROM supressao_global;
    DELETE FROM leads;
    DELETE FROM ofertas;
    DELETE FROM politicas_autonomia;
    DELETE FROM canais;
    DELETE FROM habilidades;
    DELETE FROM workspaces;
  `);
  seedWorkspaceIfNeeded(db);
}

function seedWorkspaceIfNeeded(db: DatabaseSync): void {
  const row = db
    .prepare("SELECT id FROM workspaces WHERE id = ?")
    .get(DEFAULT_WORKSPACE_ID) as { id?: string } | undefined;
  if (row?.id) return;

  const agora = new Date().toISOString();
  const ws: Workspace = {
    id: DEFAULT_WORKSPACE_ID,
    nome: "Máquina Comercial Individual",
    slug: "socio-principal",
    nome_marca: "Estúdio Atlântico Digital",
    nome_fundador: "João Silva",
    cidade_base: "Curitiba, PR",
    chave_pix_recebedor: "pix@estudioatlantico.com.br",
    regime_tributario: "MEI",
    teto_anual_brl: 81000,
    meta_mensal_brl: 12000,
    custo_hora_minimo_brl: 120,
    piso_projeto_brl: 1800,
    percentual_sinal_padrao: 50,
    desconto_avista_max_pct: 10,
    horas_livres_semana: 24,
    limite_diario_abordagens: 25,
    janela_horario_inicio: 8,
    janela_horario_fim: 20,
    nichos_vetados: [
      "apostas e jogos de azar",
      "promessa clínica médica",
      "pirâmide financeira",
      "criptomoedas especulativas",
    ],
    socio_ativo: true,
    modo_ferias: false,
    plano: "privado",
    criado_em: agora,
  };

  db.prepare(
    `INSERT INTO workspaces (
      id, nome, slug, nome_marca, nome_fundador, cidade_base, chave_pix_recebedor,
      regime_tributario, teto_anual_brl, meta_mensal_brl, custo_hora_minimo_brl,
      piso_projeto_brl, percentual_sinal_padrao, desconto_avista_max_pct,
      horas_livres_semana, limite_diario_abordagens, janela_horario_inicio,
      janela_horario_fim, nichos_vetados, socio_ativo, modo_ferias, plano, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    ws.id,
    ws.nome,
    ws.slug,
    ws.nome_marca,
    ws.nome_fundador,
    ws.cidade_base,
    ws.chave_pix_recebedor,
    ws.regime_tributario,
    ws.teto_anual_brl,
    ws.meta_mensal_brl,
    ws.custo_hora_minimo_brl,
    ws.piso_projeto_brl,
    ws.percentual_sinal_padrao,
    ws.desconto_avista_max_pct,
    ws.horas_livres_semana,
    ws.limite_diario_abordagens,
    ws.janela_horario_inicio,
    ws.janela_horario_fim,
    JSON.stringify(ws.nichos_vetados),
    ws.socio_ativo ? 1 : 0,
    ws.modo_ferias ? 1 : 0,
    ws.plano,
    ws.criado_em
  );

  // 1. Habilidades do construtor multidisciplinar
  const habilidadesSeed: Habilidade[] = [
    {
      id: "hab-landing",
      workspace_id: ws.id,
      nome: "Sites & Landing Pages de Alta Conversão",
      categoria: "site_landing",
      nivel: 5,
      horas_tipicas: 12,
      preferencia: 5,
      descricao_entregavel: "Páginas rápidas com agendamento, prova social e WhatsApp",
      ativa: true,
    },
    {
      id: "hab-app",
      workspace_id: ws.id,
      nome: "Web & Mobile Apps sob Medida",
      categoria: "web_mobile_app",
      nivel: 5,
      horas_tipicas: 20,
      preferencia: 5,
      descricao_entregavel: "Sistemas enxutos, portais de cliente e fluxos com Pix",
      ativa: true,
    },
    {
      id: "hab-slides",
      workspace_id: ws.id,
      nome: "Apresentações Executivas & Calculadoras B2B",
      categoria: "slides_apresentacao",
      nivel: 4,
      horas_tipicas: 12,
      preferencia: 4,
      descricao_entregavel: "Pitch decks comerciais e simuladores de ROI para fechamento",
      ativa: true,
    },
    {
      id: "hab-ferramenta",
      workspace_id: ws.id,
      nome: "Catálogos Digitais & Ferramentas Internas",
      categoria: "ferramenta_automacao",
      nivel: 5,
      horas_tipicas: 15,
      preferencia: 4,
      descricao_entregavel: "Portais B2B de pedidos recorrentes, calculadoras e painéis",
      ativa: true,
    },
    {
      id: "hab-video",
      workspace_id: ws.id,
      nome: "Vídeos Curtos de Conversão & Motion",
      categoria: "video_motion",
      nivel: 4,
      horas_tipicas: 10,
      preferencia: 3,
      descricao_entregavel: "Criativos verticais com roteiro persuasivo para Reels/Ads",
      ativa: true,
    },
  ];

  const insHab = db.prepare(
    `INSERT INTO habilidades (id, workspace_id, nome, categoria, nivel, horas_tipicas, preferencia, descricao_entregavel, ativa)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const h of habilidadesSeed) {
    insHab.run(
      h.id,
      h.workspace_id,
      h.nome,
      h.categoria,
      h.nivel,
      h.horas_tipicas,
      h.preferencia,
      h.descricao_entregavel,
      h.ativa ? 1 : 0
    );
  }

  // 2. Ofertas geradas pelo Estrategista de Nicho
  const ofertasDescobertas = descobrirOfertasPorHabilidades({
    workspace: ws,
    habilidades: habilidadesSeed,
  });
  const ofertasSeed: Oferta[] = ofertasDescobertas.map((o, idx) => ({
    ...o,
    id: `oferta-0${idx + 1}`,
    abordagens_realizadas: idx === 0 ? 37 : idx === 1 ? 22 : 14,
    respostas_recebidas: idx === 0 ? 9 : idx === 1 ? 5 : 3,
    deals_fechados: idx === 0 ? 1 : idx === 3 ? 1 : 0,
  }));

  const insOferta = db.prepare(
    `INSERT INTO ofertas (
      id, workspace_id, habilidade_id, titulo, nicho, perfil_comprador, dor_urgente,
      promessa_tangivel, tipo_prototipo, ticket_min_brl, ticket_alvo_brl, ticket_ideal_brl,
      horas_estimadas, score_aposta, alocacao_bandit_pct, orcamento_abordagens,
      abordagens_realizadas, respostas_recebidas, deals_fechados, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const o of ofertasSeed) {
    insOferta.run(
      o.id,
      o.workspace_id,
      o.habilidade_id,
      o.titulo,
      o.nicho,
      o.perfil_comprador,
      o.dor_urgente,
      o.promessa_tangivel,
      o.tipo_prototipo,
      o.ticket_min_brl,
      o.ticket_alvo_brl,
      o.ticket_ideal_brl,
      o.horas_estimadas,
      o.score_aposta,
      o.alocacao_bandit_pct,
      o.orcamento_abordagens,
      o.abordagens_realizadas,
      o.respostas_recebidas,
      o.deals_fechados,
      o.status
    );
  }

  // 3. Canais sociais & Matriz de Autonomia realista (Anti-Ban)
  const canaisSeed: Canal[] = [
    {
      id: "canal-whatsapp",
      workspace_id: ws.id,
      tipo: "whatsapp",
      nome_exibicao: "WhatsApp Business Oficial",
      conta_conectada: "+55 (41) 99870-1200 · Cloud API",
      conectado: true,
      modo_padrao: "aprovacao_1clique",
      automacao_oficial_disponivel: true,
      limite_diario: 35,
      enviados_hoje: 9,
      taxa_bloqueio_pct: 0.4,
      saude: "saudavel",
      escopos_concedidos: [
        "Responder conversas inbound na janela de 24h",
        "Enviar links de prévia, proposta e QR Code Pix",
        "Proibido iniciar disparo frio sem opt-in (wa.me)",
      ],
      notas_antiban:
        "Opera exclusivamente via WhatsApp Cloud API Oficial com opt-in via link wa.me ou resposta inbound.",
    },
    {
      id: "canal-email",
      workspace_id: ws.id,
      tipo: "email",
      nome_exibicao: "E-mail B2B Dedicado",
      conta_conectada: "contato@atlantico-digital.com.br (SPF/DKIM/DMARC)",
      conectado: true,
      modo_padrao: "piloto_automatico",
      automacao_oficial_disponivel: true,
      limite_diario: 30,
      enviados_hoje: 18,
      taxa_bloqueio_pct: 0.3,
      saude: "saudavel",
      escopos_concedidos: [
        "Abordagem consultiva B2B por legítimo interesse (LGPD art. 7º IX)",
        "Opt-out automático instantâneo ao responder SAIR",
      ],
      notas_antiban:
        "Domínio secundário aquecido há 45 dias; texto puro sem rastreadores invasivos; bounce < 1,2%.",
    },
    {
      id: "canal-instagram",
      workspace_id: ws.id,
      tipo: "instagram",
      nome_exibicao: "Instagram Business",
      conta_conectada: "@estudioatlantico.br · Graph API",
      conectado: true,
      modo_padrao: "rascunho",
      automacao_oficial_disponivel: true,
      limite_diario: 20,
      enviados_hoje: 5,
      taxa_bloqueio_pct: 0.0,
      saude: "saudavel",
      escopos_concedidos: [
        "Responder DMs recebidas e Comment-to-DM oficial (7 dias)",
        "DM inicial fria bloqueada na API -> preparada em Modo Rascunho",
      ],
      notas_antiban:
        "Zero automação de navegador ou bots não oficiais. Prospecção ativa opera em rascunho 1-clique.",
    },
    {
      id: "canal-linkedin",
      workspace_id: ws.id,
      tipo: "linkedin",
      nome_exibicao: "LinkedIn Executivo",
      conta_conectada: "linkedin.com/in/joaosilva-builder",
      conectado: true,
      modo_padrao: "rascunho",
      automacao_oficial_disponivel: false,
      limite_diario: 15,
      enviados_hoje: 3,
      taxa_bloqueio_pct: 0.0,
      saude: "saudavel",
      escopos_concedidos: [
        "Gerar dossiê B2B e rascunhar convite/mensagem personalizada",
        "Envio sempre humano (anti-restrição de conta)",
      ],
      notas_antiban:
        "LinkedIn proíbe automação de DM/convite. O Sócio prepara o texto exato e abre o perfil em 1 toque.",
    },
    {
      id: "canal-tiktok",
      workspace_id: ws.id,
      tipo: "tiktok",
      nome_exibicao: "TikTok Criador/Negócios",
      conta_conectada: "@atlantico.builds",
      conectado: true,
      modo_padrao: "rascunho",
      automacao_oficial_disponivel: false,
      limite_diario: 10,
      enviados_hoje: 1,
      taxa_bloqueio_pct: 0.0,
      saude: "saudavel",
      escopos_concedidos: [
        "Gerar roteiros de bastidores/protótipos para atrair tráfego ao link wa.me da bio",
      ],
      notas_antiban:
        "Usado exclusivamente como motor de atração inbound para o WhatsApp oficial.",
    },
  ];

  const insCanal = db.prepare(
    `INSERT INTO canais (
      id, workspace_id, tipo, nome_exibicao, conta_conectada, conectado, modo_padrao,
      automacao_oficial_disponivel, limite_diario, enviados_hoje, taxa_bloqueio_pct,
      saude, escopos_concedidos, notas_antiban
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const c of canaisSeed) {
    insCanal.run(
      c.id,
      c.workspace_id,
      c.tipo,
      c.nome_exibicao,
      c.conta_conectada,
      c.conectado ? 1 : 0,
      c.modo_padrao,
      c.automacao_oficial_disponivel ? 1 : 0,
      c.limite_diario,
      c.enviados_hoje,
      c.taxa_bloqueio_pct,
      c.saude,
      JSON.stringify(c.escopos_concedidos),
      c.notas_antiban
    );
  }

  const etapas: EtapaFluxo[] = [
    "prospeccao",
    "qualificacao",
    "prototipagem",
    "proposta_preco",
    "cobranca_fechamento",
  ];
  const insPol = db.prepare(
    `INSERT INTO politicas_autonomia (id, workspace_id, canal, etapa, modo, aprovacoes_consecutivas)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  for (const c of canaisSeed) {
    for (const etapa of etapas) {
      let modo: ModoAutonomia = c.modo_padrao;
      if (c.tipo === "linkedin" || c.tipo === "tiktok") {
        modo = "rascunho";
      } else if (etapa === "prototipagem" || etapa === "cobranca_fechamento") {
        modo = "piloto_automatico";
      } else if (c.tipo === "whatsapp" && etapa === "qualificacao") {
        modo = "piloto_automatico";
      } else if (etapa === "proposta_preco") {
        modo = "aprovacao_1clique";
      }
      insPol.run(
        newId(),
        ws.id,
        c.tipo,
        etapa,
        modo,
        modo === "aprovacao_1clique" ? 24 : 8
      );
    }
  }

  const expira90 = new Date(Date.now() + 90 * 86400_000).toISOString().slice(0, 10);

  // =========================================================================
  // CASO A: DEAL FINANCIADO E PRONTO PARA CONSTRUIR (Card de Projeto Fechado)
  // Studio Vértice Pilates — Campinas, SP (R$ 2.880 | Sinal Pix R$ 1.440 PAGO)
  // =========================================================================
  const ofertaPilates =
    ofertasSeed.find((o) => o.nicho.includes("Pilates")) ?? ofertasSeed[0];
  const leadVertice: Lead = {
    id: "lead-vertice",
    workspace_id: ws.id,
    oferta_id: ofertaPilates.id,
    nome_contato: "Camila Rocha",
    cargo: "Fisioterapeuta & Proprietária",
    empresa: "Studio Vértice Pilates",
    cnpj: "38.412.905/0001-71",
    cidade_uf: "Campinas, SP",
    nicho: ofertaPilates.nicho,
    fonte: "inbound_whatsapp",
    canal_primario: "whatsapp",
    handle_social: "@verticepilates.campinas",
    email_corporativo: "contato@verticepilates.com.br",
    telefone_whatsapp: "+5519997221180",
    website_atual: null,
    evidencias_dor: [
      "12 comentários 'tem horário?' sem resposta no Instagram nas últimas 3 semanas",
      "Link do Linktree na bio fora do ar; turmas das 18h abrindo vagas",
      "Perda estimada de 8 matrículas por ciclo (mensalidade R$ 290, retenção 8 meses)",
    ],
    dossie_resumo:
      "Estúdio 4,8★ (86 avaliações) perdendo aulas experimentais toda semana por demora no Direct e ausência de página de agendamento.",
    impacto_mensal_estimado_brl: 4640,
    orcamento_estimado_brl: 3200,
    score_dor: 95,
    score_capacidade_pagamento: 88,
    score_qualificacao: 94,
    base_legal_lgpd: "consentimento_inbound",
    opt_in_confirmado: true,
    status_ruido: "relevante",
    motivo_descarte: null,
    expira_anonimizacao_em: expira90,
    criado_em: agora,
  };
  inserirLeadRow(db, leadVertice);

  const dealVerticeId = "deal-vertice";
  const pacVertice = gerarPropostaEEscopoBlindado({
    workspace: ws,
    lead: leadVertice,
    oferta: ofertaPilates,
    dealId: dealVerticeId,
    pacoteSelecionado: "melhor",
    descontoExtraPct: 10,
    versaoEscopo: 2,
  });
  const valorTotalVertice = 2880;
  const sinalVertice = 1440;
  const saldoVertice = 1440;

  // Inserimos inicialmente em 'proposta_enviada' para respeitar a Trava Dura SQL!
  db.prepare(
    `INSERT INTO deals (
      id, workspace_id, lead_id, oferta_id, titulo, estado, pacote_escolhido,
      valor_total_brl, percentual_sinal, valor_sinal_brl, valor_saldo_brl,
      desconto_aplicado_pct, horas_estimadas, horas_reais, prazo_dias_uteis,
      data_limite_entrega, urgencia, humano_assumiu, criado_em, atualizado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    dealVerticeId,
    ws.id,
    leadVertice.id,
    ofertaPilates.id,
    "Landing Page Aula Experimental + Agenda WhatsApp — Studio Vértice",
    "proposta_enviada",
    "melhor",
    valorTotalVertice,
    50,
    sinalVertice,
    saldoVertice,
    10,
    14,
    null,
    6,
    null,
    "imediata",
    0,
    agora,
    agora
  );

  const protoVertice = construirPrototipoRapido({
    workspace: ws,
    lead: leadVertice,
    oferta: ofertaPilates,
    dealId: dealVerticeId,
    sufixoUnico: "vertice",
  });
  inserirPrototipoRow(db, {
    ...protoVertice,
    id: "proto-vertice",
    visualizacoes: 4,
    criado_em: agora,
  });

  inserirPropostaRow(db, {
    ...pacVertice.proposta,
    id: "prop-vertice",
    criado_em: agora,
  });

  const escopoVerticeId = "esc-vertice";
  const escopoVertice: Escopo = {
    ...pacVertice.escopo,
    id: escopoVerticeId,
    criado_em: agora,
  };
  inserirEscopoRow(db, escopoVertice);

  // Assinatura eletrônica + Pagamento do Sinal confirmado -> Libera Trava SQL para 'financiado'
  db.prepare(
    `INSERT INTO assinaturas (
      id, workspace_id, deal_id, escopo_id, provedor, status, nome_assinante,
      documento_cpf_cnpj, email_assinante, ip_assinante, hash_assinado, assinado_em, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    "sig-vertice",
    ws.id,
    dealVerticeId,
    escopoVerticeId,
    "zapsign_nativo",
    "assinado",
    "Camila Rocha",
    "38.412.905/0001-71",
    "contato@verticepilates.com.br",
    "177.84.112.19",
    escopoVertice.hash_sha256,
    agora,
    agora
  );

  const pixSinalVertice = gerarPixCopiaECola({
    chavePix: ws.chave_pix_recebedor,
    nomeRecebedor: ws.nome_marca,
    cidadeRecebedor: "CURITIBA",
    valorBrl: sinalVertice,
    txid: "SINALVERTICE1440",
    descricao: "SINAL 50 STUDIO VERTICE",
  });
  db.prepare(
    `INSERT INTO pagamentos (
      id, workspace_id, deal_id, tipo, descricao, valor_brl, provedor,
      cobranca_externa_id, pix_copia_cola, status, vencimento_em, confirmado_em, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    "pag-vertice-sinal",
    ws.id,
    dealVerticeId,
    "sinal",
    "Sinal 50% (Início de Produção) — Studio Vértice Pilates",
    sinalVertice,
    "asaas_pix",
    "pay_sinal_vertice_01",
    pixSinalVertice,
    "confirmado",
    agora,
    agora,
    agora
  );

  // Agora o banco autoriza a transição para 'em_producao'!
  const dealVerticeObj: Deal = {
    id: dealVerticeId,
    workspace_id: ws.id,
    lead_id: leadVertice.id,
    oferta_id: ofertaPilates.id,
    titulo: "Landing Page Aula Experimental + Agenda WhatsApp — Studio Vértice",
    estado: "em_producao",
    pacote_escolhido: "melhor",
    valor_total_brl: valorTotalVertice,
    percentual_sinal: 50,
    valor_sinal_brl: sinalVertice,
    valor_saldo_brl: saldoVertice,
    desconto_aplicado_pct: 10,
    horas_estimadas: 14,
    horas_reais: 4,
    prazo_dias_uteis: 6,
    data_limite_entrega: null,
    urgencia: "imediata",
    humano_assumiu: false,
    criado_em: agora,
    atualizado_em: agora,
  };

  const cardMontado = construirCardProjetoFechado({
    workspace: ws,
    deal: dealVerticeObj,
    lead: leadVertice,
    oferta: ofertaPilates,
    escopo: escopoVertice,
    prototipo: {
      ...protoVertice,
      id: "proto-vertice",
      visualizacoes: 4,
      criado_em: agora,
    },
    horasFilaAtual: 0,
  });
  cardMontado.card.checklist_entregaveis[0].concluido = true;
  cardMontado.card.roadmap_construcao[0].concluida = true;
  cardMontado.card.materiais_cliente_status[0].recebido = true;

  db.prepare(
    `UPDATE deals SET estado = 'em_producao', horas_reais = 4, prazo_dias_uteis = ?, data_limite_entrega = ? WHERE id = ?`
  ).run(
    cardMontado.prazoRealistaDiasUteis,
    cardMontado.dataLimiteIso,
    dealVerticeId
  );

  inserirCardProjetoRow(db, {
    ...cardMontado.card,
    id: "card-vertice",
    criado_em: agora,
  });

  inserirMensagemRow(db, {
    id: newId(),
    workspace_id: ws.id,
    deal_id: dealVerticeId,
    canal: "whatsapp",
    direcao: "entrada",
    autor: "cliente",
    conteudo:
      "Oi! Vi a prévia da página do Vértice no e-mail, ficou muito bonita! Hoje perco muita aluna porque demoro pra responder no direct. Quanto fica?",
    tipo_midia: "texto",
    status_envio: "enviada",
    criado_em: agora,
  });
  inserirMensagemRow(db, {
    id: newId(),
    workspace_id: ws.id,
    deal_id: dealVerticeId,
    canal: "whatsapp",
    direcao: "saida",
    autor: "agente_ia",
    conteudo:
      "Oi, Camila! Sou o assistente de IA do João. Fechamos o Pacote Completo em R$ 2.880 no Pix (R$ 1.440 de sinal + R$ 1.440 só na entrega) com escopo blindado de 6 dias úteis. Sinal confirmado — projeto já em construção!",
    tipo_midia: "texto",
    status_envio: "enviada",
    criado_em: agora,
  });

  inserirNotificacaoRow(db, {
    id: "noti-card-vertice",
    workspace_id: ws.id,
    deal_id: dealVerticeId,
    tipo: "card_financiado",
    categoria_checkin: null,
    titulo: "Card Financiado Liberado: Studio Vértice Pilates",
    resumo_curto:
      "Termo assinado + Sinal Pix de R$ 1.440 confirmado via webhook. Protótipo aprovado e escopo travado.",
    recomendacao_socio:
      "Iniciar construção pelo pacote inicial; restam R$ 1.440 garantidos na entrega.",
    racional_por_que:
      "Passou pelas duas travas obrigatórias (assinatura SHA-256 + Pix compensado). Ocupa 14h das suas 24h semanais.",
    resolvida: true,
    acao_tomada: "Card aceito na fila de produção",
    criado_em: agora,
  });

  // =========================================================================
  // CASO B: CHECK-IN CIRÚRGICO PENDENTE (Única interrupção ativa para você!)
  // Clínica OdontoPrime Jardins — São Paulo, SP (App Pré-Avaliação R$ 5.400)
  // =========================================================================
  const ofertaApp =
    ofertasSeed.find((o) => o.nicho.includes("Odontológicas")) ?? ofertasSeed[0];
  const leadOdonto: Lead = {
    id: "lead-odontoprime",
    workspace_id: ws.id,
    oferta_id: ofertaApp.id,
    nome_contato: "Dr. Rafael Nogueira",
    cargo: "Diretor Clínico & Sócio",
    empresa: "Clínica OdontoPrime Jardins",
    cnpj: "29.650.114/0001-08",
    cidade_uf: "São Paulo, SP",
    nicho: ofertaApp.nicho,
    fonte: "inbound_whatsapp",
    canal_primario: "whatsapp",
    handle_social: "@odontoprime.jardins",
    email_corporativo: "rafael@odontoprimejardins.com.br",
    telefone_whatsapp: "+5511996108844",
    website_atual: "https://odontoprimejardins.com.br",
    evidencias_dor: [
      "34% de faltas (no-show) em avaliações de implante/facetas nas últimas 4 semanas",
      "Recepção sobrecarregada respondendo curiosos sem filtro de orçamento",
      "Viu o protótipo mobile 5 vezes hoje e compartilhou com a sócia",
    ],
    dossie_resumo:
      "Clínica premium nos Jardins perdendo ~R$ 11 mil/mês em horários vagos de cadeira; quer implantar triagem + reserva com Pix imediatamente.",
    impacto_mensal_estimado_brl: 11200,
    orcamento_estimado_brl: 5500,
    score_dor: 96,
    score_capacidade_pagamento: 94,
    score_qualificacao: 95,
    base_legal_lgpd: "consentimento_inbound",
    opt_in_confirmado: true,
    status_ruido: "relevante",
    motivo_descarte: null,
    expira_anonimizacao_em: expira90,
    criado_em: agora,
  };
  inserirLeadRow(db, leadOdonto);

  const dealOdontoId = "deal-odontoprime";
  const pacOdonto = gerarPropostaEEscopoBlindado({
    workspace: ws,
    lead: leadOdonto,
    oferta: ofertaApp,
    dealId: dealOdontoId,
    pacoteSelecionado: "melhor",
  });

  db.prepare(
    `INSERT INTO deals (
      id, workspace_id, lead_id, oferta_id, titulo, estado, pacote_escolhido,
      valor_total_brl, percentual_sinal, valor_sinal_brl, valor_saldo_brl,
      desconto_aplicado_pct, horas_estimadas, horas_reais, prazo_dias_uteis,
      data_limite_entrega, urgencia, humano_assumiu, criado_em, atualizado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    dealOdontoId,
    ws.id,
    leadOdonto.id,
    ofertaApp.id,
    "Web App Pré-Avaliação & Agenda Pix Anti-Falta — OdontoPrime",
    "checkin_cirurgico",
    "melhor",
    pacOdonto.valorEscolhidoBrl,
    50,
    Math.round(pacOdonto.valorEscolhidoBrl * 0.5),
    pacOdonto.valorEscolhidoBrl - Math.round(pacOdonto.valorEscolhidoBrl * 0.5),
    0,
    ofertaApp.horas_estimadas,
    null,
    pacOdonto.prazoDiasUteis,
    null,
    "imediata",
    0,
    agora,
    agora
  );

  const protoOdonto = construirPrototipoRapido({
    workspace: ws,
    lead: leadOdonto,
    oferta: ofertaApp,
    dealId: dealOdontoId,
    sufixoUnico: "odontoprime",
  });
  inserirPrototipoRow(db, {
    ...protoOdonto,
    id: "proto-odontoprime",
    visualizacoes: 5,
    criado_em: agora,
  });
  inserirPropostaRow(db, {
    ...pacOdonto.proposta,
    id: "prop-odontoprime",
    criado_em: agora,
  });
  inserirEscopoRow(db, {
    ...pacOdonto.escopo,
    id: "esc-odontoprime",
    criado_em: agora,
  });

  inserirMensagemRow(db, {
    id: newId(),
    workspace_id: ws.id,
    deal_id: dealOdontoId,
    canal: "whatsapp",
    direcao: "entrada",
    autor: "cliente",
    conteudo:
      "Mostrei o protótipo das 3 telas pra minha sócia e adoramos. Nosso orçamento gira em torno de R$ 5 mil. Se o João confirmar que consegue entregar na próxima semana, já assinamos e fazemos o Pix hoje.",
    tipo_midia: "texto",
    status_envio: "enviada",
    criado_em: agora,
  });

  inserirNotificacaoRow(db, {
    id: "noti-checkin-odonto",
    workspace_id: ws.id,
    deal_id: dealOdontoId,
    tipo: "checkin_cirurgico",
    categoria_checkin: "gesto_humano_lead_quente",
    titulo: "Lead Quente Pronto p/ Fechar: Clínica OdontoPrime Jardins",
    resumo_curto: `Dr. Rafael viu a prévia 5x com a sócia, confirmou orçamento e quer fechar hoje (${
      pacOdonto.valorEscolhidoBrl >= 1000
        ? `R$ ${pacOdonto.valorEscolhidoBrl.toLocaleString("pt-BR")}`
        : pacOdonto.valorEscolhidoBrl
    }).`,
    recomendacao_socio:
      "Aprovar envio imediato da Proposta + Termo + Pix de 50% (opcional: gravar áudio curto de 15s dando boas-vindas).",
    racional_por_que:
      "Ticket elevado (> R$ 4.500) + pedido explícito de confirmação de agenda do fundador. Um toque humano aqui eleva a conversão de fechamento para >75%.",
    resolvida: false,
    acao_tomada: null,
    criado_em: agora,
  });

  // =========================================================================
  // CASO C: PROJETO CONCLUÍDO E 100% QUITADO NESTE MÊS (Histórico no Cofre)
  // Torrefação Serra Negra — Catálogo B2B com Pix (R$ 4.200 quitado)
  // =========================================================================
  const ofertaCat = ofertasSeed[3] ?? ofertasSeed[0];
  const leadSerra: Lead = {
    id: "lead-serranegra",
    workspace_id: ws.id,
    oferta_id: ofertaCat.id,
    nome_contato: "Eduardo Toledo",
    cargo: "Fundador",
    empresa: "Torrefação Serra Negra Cafés Especiais",
    cnpj: "19.882.401/0001-33",
    cidade_uf: "Belo Horizonte, MG",
    nicho: ofertaCat.nicho,
    fonte: "email_b2b",
    canal_primario: "whatsapp",
    handle_social: "@serranegracafes",
    email_corporativo: "eduardo@serranegracafes.com.br",
    telefone_whatsapp: "+5531998412200",
    website_atual: null,
    evidencias_dor: ["Recebia 60 pedidos B2B/semana manualmente no WhatsApp"],
    dossie_resumo: "Atacado de cafés especiais para cafeterias e empórios.",
    impacto_mensal_estimado_brl: 8200,
    orcamento_estimado_brl: 4500,
    score_dor: 90,
    score_capacidade_pagamento: 91,
    score_qualificacao: 91,
    base_legal_lgpd: "legitimo_interesse_b2b",
    opt_in_confirmado: true,
    status_ruido: "relevante",
    motivo_descarte: null,
    expira_anonimizacao_em: expira90,
    criado_em: agora,
  };
  inserirLeadRow(db, leadSerra);

  const dealSerraId = "deal-serranegra";
  const pacSerra = gerarPropostaEEscopoBlindado({
    workspace: ws,
    lead: leadSerra,
    oferta: ofertaCat,
    dealId: dealSerraId,
    pacoteSelecionado: "melhor",
  });

  db.prepare(
    `INSERT INTO deals (
      id, workspace_id, lead_id, oferta_id, titulo, estado, pacote_escolhido,
      valor_total_brl, percentual_sinal, valor_sinal_brl, valor_saldo_brl,
      desconto_aplicado_pct, horas_estimadas, horas_reais, prazo_dias_uteis,
      data_limite_entrega, urgencia, humano_assumiu, criado_em, atualizado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    dealSerraId,
    ws.id,
    leadSerra.id,
    ofertaCat.id,
    "Catálogo B2B Recorrente com Checkout Pix — Serra Negra",
    "proposta_enviada",
    "melhor",
    4200,
    50,
    2100,
    2100,
    0,
    15,
    13.5,
    5,
    agora.slice(0, 10),
    "alta",
    0,
    agora,
    agora
  );

  const protoSerra = construirPrototipoRapido({
    workspace: ws,
    lead: leadSerra,
    oferta: ofertaCat,
    dealId: dealSerraId,
    sufixoUnico: "serranegra",
  });
  inserirPrototipoRow(db, {
    ...protoSerra,
    id: "proto-serranegra",
    visualizacoes: 6,
    criado_em: agora,
  });
  const escopoSerra: Escopo = {
    ...pacSerra.escopo,
    id: "esc-serranegra",
    criado_em: agora,
  };
  inserirPropostaRow(db, {
    ...pacSerra.proposta,
    id: "prop-serranegra",
    criado_em: agora,
  });
  inserirEscopoRow(db, escopoSerra);

  db.prepare(
    `INSERT INTO assinaturas (
      id, workspace_id, deal_id, escopo_id, provedor, status, nome_assinante,
      documento_cpf_cnpj, email_assinante, ip_assinante, hash_assinado, assinado_em, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    "sig-serranegra",
    ws.id,
    dealSerraId,
    escopoSerra.id,
    "zapsign_nativo",
    "assinado",
    "Eduardo Toledo",
    "19.882.401/0001-33",
    "eduardo@serranegracafes.com.br",
    "189.12.77.90",
    escopoSerra.hash_sha256,
    agora,
    agora
  );

  db.prepare(
    `INSERT INTO pagamentos (
      id, workspace_id, deal_id, tipo, descricao, valor_brl, provedor,
      cobranca_externa_id, pix_copia_cola, status, vencimento_em, confirmado_em, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    "pag-serra-sinal",
    ws.id,
    dealSerraId,
    "sinal",
    "Sinal 50% — Torrefação Serra Negra",
    2100,
    "asaas_pix",
    "pay_sinal_serra_01",
    gerarPixCopiaECola({
      chavePix: ws.chave_pix_recebedor,
      nomeRecebedor: ws.nome_marca,
      cidadeRecebedor: "CURITIBA",
      valorBrl: 2100,
      txid: "SINALSERRA2100",
    }),
    "confirmado",
    agora,
    agora,
    agora
  );

  db.prepare(
    `INSERT INTO pagamentos (
      id, workspace_id, deal_id, tipo, descricao, valor_brl, provedor,
      cobranca_externa_id, pix_copia_cola, status, vencimento_em, confirmado_em, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    "pag-serra-saldo",
    ws.id,
    dealSerraId,
    "saldo",
    "Saldo Final 50% (Liberação Cofre) — Torrefação Serra Negra",
    2100,
    "asaas_pix",
    "pay_saldo_serra_01",
    gerarPixCopiaECola({
      chavePix: ws.chave_pix_recebedor,
      nomeRecebedor: ws.nome_marca,
      cidadeRecebedor: "CURITIBA",
      valorBrl: 2100,
      txid: "SALDOSERRA2100",
    }),
    "confirmado",
    agora,
    agora,
    agora
  );

  db.prepare(`UPDATE deals SET estado = 'encerrado' WHERE id = ?`).run(dealSerraId);

  const pacoteSerra = empacotarEntregaFinal({
    workspace: ws,
    deal: {
      id: dealSerraId,
      workspace_id: ws.id,
      lead_id: leadSerra.id,
      oferta_id: ofertaCat.id,
      titulo: "Catálogo B2B Recorrente com Checkout Pix — Serra Negra",
      estado: "encerrado",
      pacote_escolhido: "melhor",
      valor_total_brl: 4200,
      percentual_sinal: 50,
      valor_sinal_brl: 2100,
      valor_saldo_brl: 2100,
      desconto_aplicado_pct: 0,
      horas_estimadas: 15,
      horas_reais: 13.5,
      prazo_dias_uteis: 5,
      data_limite_entrega: agora.slice(0, 10),
      urgencia: "alta",
      humano_assumiu: false,
      criado_em: agora,
      atualizado_em: agora,
    },
    lead: leadSerra,
    escopo: escopoSerra,
    prototipo: {
      ...protoSerra,
      id: "proto-serranegra",
      visualizacoes: 6,
      criado_em: agora,
    },
  });

  const cardSerra = construirCardProjetoFechado({
    workspace: ws,
    deal: {
      id: dealSerraId,
      workspace_id: ws.id,
      lead_id: leadSerra.id,
      oferta_id: ofertaCat.id,
      titulo: "Catálogo B2B Recorrente com Checkout Pix — Serra Negra",
      estado: "encerrado",
      pacote_escolhido: "melhor",
      valor_total_brl: 4200,
      percentual_sinal: 50,
      valor_sinal_brl: 2100,
      valor_saldo_brl: 2100,
      desconto_aplicado_pct: 0,
      horas_estimadas: 15,
      horas_reais: 13.5,
      prazo_dias_uteis: 5,
      data_limite_entrega: agora.slice(0, 10),
      urgencia: "alta",
      humano_assumiu: false,
      criado_em: agora,
      atualizado_em: agora,
    },
    lead: leadSerra,
    oferta: ofertaCat,
    escopo: escopoSerra,
    prototipo: {
      ...protoSerra,
      id: "proto-serranegra",
      visualizacoes: 6,
      criado_em: agora,
    },
    horasFilaAtual: 0,
  });

  inserirCardProjetoRow(db, {
    ...cardSerra.card,
    id: "card-serranegra",
    checklist_entregaveis: cardSerra.card.checklist_entregaveis.map((i) => ({
      ...i,
      concluido: true,
    })),
    roadmap_construcao: cardSerra.card.roadmap_construcao.map((r) => ({
      ...r,
      concluida: true,
    })),
    url_entrega_previa: `/entrega/${dealSerraId}`,
    pacote_final_conteudo: pacoteSerra,
    entregue_em: agora,
    encerrado_em: agora,
    criado_em: agora,
  });

  // =========================================================================
  // CASO D: RUÍDO OPERACIONAL FILTRADO SILENCIOSAMENTE (Bastidores / Anti-Ruído)
  // =========================================================================
  const ruidosSeed: {
    empresa: string;
    contato: string;
    cidade: string;
    motivo: string;
    orcamento: number;
  }[] = [
    {
      empresa: "Clone iFood Express",
      contato: "Kleber Araújo",
      cidade: "São Paulo, SP",
      motivo: "Pechincheiro: pediu aplicativo completo de delivery + motoboys por R$ 400.",
      orcamento: 400,
    },
    {
      empresa: "Estética Bela Face",
      contato: "Vanessa Lima",
      cidade: "Sorocaba, SP",
      motivo: "Sem resposta após 2 follow-ups respeitosos (D+10). Arquivado sem alarde.",
      orcamento: 0,
    },
    {
      empresa: "Barbearia Viking Club",
      contato: "Rodrigo Nunes",
      cidade: "Londrina, PR",
      motivo: "Respondeu 'SAIR' no e-mail B2B -> incluído imediatamente na Lista de Supressão LGPD.",
      orcamento: 0,
    },
    {
      empresa: "Curso Milionário Bet",
      contato: "Felipe Costa",
      cidade: "Rio de Janeiro, RJ",
      motivo: "Nicho vetado pela política do construtor ('apostas e jogos de azar'). Bloqueado pela Sentinela.",
      orcamento: 6000,
    },
  ];

  for (const [idx, r] of ruidosSeed.entries()) {
    const lid = `lead-ruido-${idx + 1}`;
    inserirLeadRow(db, {
      id: lid,
      workspace_id: ws.id,
      oferta_id: ofertasSeed[0].id,
      nome_contato: r.contato,
      cargo: "Contato Inicial",
      empresa: r.empresa,
      cnpj: null,
      cidade_uf: r.cidade,
      nicho: "Filtrado pelo Escudo Anti-Ruído",
      fonte: "email_b2b",
      canal_primario: "email",
      handle_social: null,
      email_corporativo: `contato@exemplo-${idx}.com.br`,
      telefone_whatsapp: null,
      website_atual: null,
      evidencias_dor: [],
      dossie_resumo: r.motivo,
      impacto_mensal_estimado_brl: 0,
      orcamento_estimado_brl: r.orcamento,
      score_dor: 15,
      score_capacidade_pagamento: 10,
      score_qualificacao: 12,
      base_legal_lgpd: "legitimo_interesse_b2b",
      opt_in_confirmado: false,
      status_ruido: idx === 2 ? "suprimido" : "descartado_silencioso",
      motivo_descarte: r.motivo,
      expira_anonimizacao_em: expira90,
      criado_em: agora,
    });

    db.prepare(
      `INSERT INTO deals (
        id, workspace_id, lead_id, oferta_id, titulo, estado, pacote_escolhido,
        valor_total_brl, percentual_sinal, valor_sinal_brl, valor_saldo_brl,
        desconto_aplicado_pct, horas_estimadas, horas_reais, prazo_dias_uteis,
        data_limite_entrega, urgencia, humano_assumiu, criado_em, atualizado_em
      ) VALUES (?, ?, ?, ?, ?, 'arquivado', 'bom', 0, 50, 0, 0, 0, 0, null, 0, null, 'baixa', 0, ?, ?)`
    ).run(`deal-ruido-${idx + 1}`, ws.id, lid, ofertasSeed[0].id, `Descartado — ${r.empresa}`, agora, agora);
  }

  // Logs iniciais de bastidores dos agentes
  const logsIniciais: Omit<ExecucaoAgente, "id">[] = [
    {
      workspace_id: ws.id,
      deal_id: null,
      agente: "Estrategista de Nicho",
      acao: "Alocação Bandit 70/30",
      resumo:
        "Priorizou 'Página Aula Experimental Pilates' (score 92,4) e 'Web App Anti-Falta Odonto' (score 93,8).",
      custo_brl: 0.08,
      visivel_apenas_bastidores: true,
      criado_em: agora,
    },
    {
      workspace_id: ws.id,
      deal_id: null,
      agente: "Sentinela Anti-Bloqueio",
      acao: "Filtragem Cognitiva",
      resumo:
        "Absorveu 4 interações improdutivas (1 pechincha R$ 400, 1 nicho vetado, 1 sem resposta, 1 opt-out LGPD) sem notificar você.",
      custo_brl: 0.01,
      visivel_apenas_bastidores: true,
      criado_em: agora,
    },
    {
      workspace_id: ws.id,
      deal_id: dealVerticeId,
      agente: "Guardião Financeiro",
      acao: "Webhook Pix Sinal Confirmado",
      resumo:
        "Validou assinatura SHA-256 + Pix de R$ 1.440 de Studio Vértice Pilates e liberou Card de Produção.",
      custo_brl: 0.0,
      visivel_apenas_bastidores: true,
      criado_em: agora,
    },
  ];
  for (const log of logsIniciais) {
    inserirExecucaoAgente(db, { ...log, id: newId() });
  }
}

// ============================================================================
// HELPERS DE PERSISTÊNCIA E LEITURA TIPADA
// ============================================================================

export function inserirLeadRow(db: DatabaseSync, l: Lead): void {
  db.prepare(
    `INSERT INTO leads (
      id, workspace_id, oferta_id, nome_contato, cargo, empresa, cnpj, cidade_uf, nicho,
      fonte, canal_primario, handle_social, email_corporativo, telefone_whatsapp,
      website_atual, evidencias_dor, dossie_resumo, impacto_mensal_estimado_brl,
      orcamento_estimado_brl, score_dor, score_capacidade_pagamento, score_qualificacao,
      base_legal_lgpd, opt_in_confirmado, status_ruido, motivo_descarte,
      expira_anonimizacao_em, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    l.id,
    l.workspace_id,
    l.oferta_id,
    l.nome_contato,
    l.cargo,
    l.empresa,
    l.cnpj,
    l.cidade_uf,
    l.nicho,
    l.fonte,
    l.canal_primario,
    l.handle_social,
    l.email_corporativo,
    l.telefone_whatsapp,
    l.website_atual,
    JSON.stringify(l.evidencias_dor),
    l.dossie_resumo,
    l.impacto_mensal_estimado_brl,
    l.orcamento_estimado_brl,
    l.score_dor,
    l.score_capacidade_pagamento,
    l.score_qualificacao,
    l.base_legal_lgpd,
    l.opt_in_confirmado ? 1 : 0,
    l.status_ruido,
    l.motivo_descarte,
    l.expira_anonimizacao_em,
    l.criado_em
  );
}

export function inserirPrototipoRow(db: DatabaseSync, p: Prototipo): void {
  db.prepare(
    `INSERT INTO prototipos (
      id, workspace_id, deal_id, tipo, titulo, slug_publico, conteudo_estruturado,
      html_preview, marca_dagua, avaliacao_qualidade, aprovado_avaliador,
      visualizacoes, custo_geracao_brl, expira_em, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    p.id,
    p.workspace_id,
    p.deal_id,
    p.tipo,
    p.titulo,
    p.slug_publico,
    JSON.stringify(p.conteudo_estruturado),
    p.html_preview,
    p.marca_dagua ? 1 : 0,
    JSON.stringify(p.avaliacao_qualidade),
    p.aprovado_avaliador ? 1 : 0,
    p.visualizacoes,
    p.custo_geracao_brl,
    p.expira_em,
    p.criado_em
  );
}

export function inserirPropostaRow(db: DatabaseSync, p: Proposta): void {
  db.prepare(
    `INSERT OR REPLACE INTO propostas (
      id, workspace_id, deal_id, valor_anual_cliente_brl, racional_precificacao,
      opcoes_pacotes, validade_dias, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    p.id,
    p.workspace_id,
    p.deal_id,
    p.valor_anual_cliente_brl,
    p.racional_precificacao,
    JSON.stringify(p.opcoes_pacotes),
    p.validade_dias,
    p.criado_em
  );
}

export function inserirEscopoRow(db: DatabaseSync, e: Escopo): void {
  db.prepare(
    `INSERT INTO escopos (
      id, workspace_id, deal_id, versao, resumo_objetivo, entregaveis,
      requisitos_funcionais, formato_entrega, fora_do_escopo, cliente_fornece,
      criterios_aceite, max_revisoes, janela_revisao_dias, aceite_tacito_dias,
      clausula_pi, validado_advogado_diabo, alertas_validador, hash_sha256, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    e.id,
    e.workspace_id,
    e.deal_id,
    e.versao,
    e.resumo_objetivo,
    JSON.stringify(e.entregaveis),
    JSON.stringify(e.requisitos_funcionais),
    e.formato_entrega,
    JSON.stringify(e.fora_do_escopo),
    JSON.stringify(e.cliente_fornece),
    JSON.stringify(e.criterios_aceite),
    e.max_revisoes,
    e.janela_revisao_dias,
    e.aceite_tacito_dias,
    e.clausula_pi,
    e.validado_advogado_diabo ? 1 : 0,
    JSON.stringify(e.alertas_validador),
    e.hash_sha256,
    e.criado_em
  );
}

export function inserirCardProjetoRow(db: DatabaseSync, c: CardProjeto): void {
  db.prepare(
    `INSERT OR REPLACE INTO cards_projeto (
      id, workspace_id, deal_id, perfil_cliente_resumo, dor_diagnosticada,
      checklist_entregaveis, roadmap_construcao, notas_arquitetura,
      materiais_cliente_status, url_entrega_previa, pacote_final_conteudo,
      entregue_em, encerrado_em, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    c.id,
    c.workspace_id,
    c.deal_id,
    c.perfil_cliente_resumo,
    c.dor_diagnosticada,
    JSON.stringify(c.checklist_entregaveis),
    JSON.stringify(c.roadmap_construcao),
    c.notas_arquitetura,
    JSON.stringify(c.materiais_cliente_status),
    c.url_entrega_previa,
    c.pacote_final_conteudo ? JSON.stringify(c.pacote_final_conteudo) : null,
    c.entregue_em,
    c.encerrado_em,
    c.criado_em
  );
}

export function inserirMensagemRow(db: DatabaseSync, m: Mensagem): void {
  db.prepare(
    `INSERT INTO mensagens (
      id, workspace_id, deal_id, canal, direcao, autor, conteudo,
      tipo_midia, status_envio, url_acao_externa, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    m.id,
    m.workspace_id,
    m.deal_id,
    m.canal,
    m.direcao,
    m.autor,
    m.conteudo,
    m.tipo_midia,
    m.status_envio,
    m.url_acao_externa ?? null,
    m.criado_em
  );
}

export function inserirNotificacaoRow(db: DatabaseSync, n: Notificacao): void {
  db.prepare(
    `INSERT INTO notificacoes (
      id, workspace_id, deal_id, tipo, categoria_checkin, titulo,
      resumo_curto, recomendacao_socio, racional_por_que, resolvida, acao_tomada, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    n.id,
    n.workspace_id,
    n.deal_id,
    n.tipo,
    n.categoria_checkin,
    n.titulo,
    n.resumo_curto,
    n.recomendacao_socio,
    n.racional_por_que,
    n.resolvida ? 1 : 0,
    n.acao_tomada,
    n.criado_em
  );
}

export function inserirExecucaoAgente(db: DatabaseSync, e: ExecucaoAgente): void {
  db.prepare(
    `INSERT INTO execucoes_agente (
      id, workspace_id, deal_id, agente, acao, resumo, custo_brl, visivel_apenas_bastidores, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    e.id,
    e.workspace_id,
    e.deal_id,
    e.agente,
    e.acao,
    e.resumo,
    e.custo_brl,
    e.visivel_apenas_bastidores ? 1 : 0,
    e.criado_em
  );
}

// ============================================================================
// LEITORES TIPADOS DO WORKSPACE
// ============================================================================

export function lerWorkspace(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): Workspace {
  const r = db
    .prepare("SELECT * FROM workspaces WHERE id = ?")
    .get(workspaceId) as Record<string, unknown>;
  return {
    ...(r as unknown as Workspace),
    nichos_vetados: JSON.parse(String(r.nichos_vetados || "[]")),
    socio_ativo: Boolean(r.socio_ativo),
    modo_ferias: Boolean(r.modo_ferias),
  };
}

export function lerHabilidades(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): Habilidade[] {
  const rows = db
    .prepare("SELECT * FROM habilidades WHERE workspace_id = ? ORDER BY preferencia DESC")
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({
    ...(r as unknown as Habilidade),
    ativa: Boolean(r.ativa),
  }));
}

export function lerOfertas(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): Oferta[] {
  const rows = db
    .prepare("SELECT * FROM ofertas WHERE workspace_id = ? ORDER BY score_aposta DESC")
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({ ...(r as unknown as Oferta) }));
}

export function lerCanais(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): Canal[] {
  const rows = db
    .prepare("SELECT * FROM canais WHERE workspace_id = ?")
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({
    ...(r as unknown as Canal),
    conectado: Boolean(r.conectado),
    automacao_oficial_disponivel: Boolean(r.automacao_oficial_disponivel),
    escopos_concedidos: JSON.parse(String(r.escopos_concedidos || "[]")),
  }));
}

export function lerPoliticasAutonomia(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): PoliticaAutonomia[] {
  const rows = db
    .prepare("SELECT * FROM politicas_autonomia WHERE workspace_id = ?")
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({ ...(r as unknown as PoliticaAutonomia) }));
}

export function lerLeads(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): Lead[] {
  const rows = db
    .prepare("SELECT * FROM leads WHERE workspace_id = ? ORDER BY criado_em DESC")
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({
    ...(r as unknown as Lead),
    evidencias_dor: JSON.parse(String(r.evidencias_dor || "[]")),
    opt_in_confirmado: Boolean(r.opt_in_confirmado),
  }));
}

export function lerDeals(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): Deal[] {
  const rows = db
    .prepare("SELECT * FROM deals WHERE workspace_id = ? ORDER BY atualizado_em DESC")
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({
    ...(r as unknown as Deal),
    humano_assumiu: Boolean(r.humano_assumiu),
  }));
}

export function lerMensagens(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): Mensagem[] {
  const rows = db
    .prepare("SELECT * FROM mensagens WHERE workspace_id = ? ORDER BY criado_em ASC")
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({ ...(r as unknown as Mensagem) }));
}

export function lerPrototipos(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): Prototipo[] {
  const rows = db
    .prepare("SELECT * FROM prototipos WHERE workspace_id = ? ORDER BY criado_em DESC")
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({
    ...(r as unknown as Prototipo),
    conteudo_estruturado: JSON.parse(String(r.conteudo_estruturado || "{}")),
    marca_dagua: Boolean(r.marca_dagua),
    avaliacao_qualidade: JSON.parse(String(r.avaliacao_qualidade || "{}")),
    aprovado_avaliador: Boolean(r.aprovado_avaliador),
  }));
}

export function lerPropostas(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): Proposta[] {
  const rows = db
    .prepare("SELECT * FROM propostas WHERE workspace_id = ?")
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({
    ...(r as unknown as Proposta),
    opcoes_pacotes: JSON.parse(String(r.opcoes_pacotes || "[]")),
  }));
}

export function lerEscopos(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): Escopo[] {
  const rows = db
    .prepare("SELECT * FROM escopos WHERE workspace_id = ? ORDER BY versao DESC")
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({
    ...(r as unknown as Escopo),
    entregaveis: JSON.parse(String(r.entregaveis || "[]")),
    requisitos_funcionais: JSON.parse(String(r.requisitos_funcionais || "[]")),
    fora_do_escopo: JSON.parse(String(r.fora_do_escopo || "[]")),
    cliente_fornece: JSON.parse(String(r.cliente_fornece || "[]")),
    criterios_aceite: JSON.parse(String(r.criterios_aceite || "[]")),
    validado_advogado_diabo: Boolean(r.validado_advogado_diabo),
    alertas_validador: JSON.parse(String(r.alertas_validador || "[]")),
  }));
}

export function lerAssinaturas(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): Assinatura[] {
  const rows = db
    .prepare("SELECT * FROM assinaturas WHERE workspace_id = ?")
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({ ...(r as unknown as Assinatura) }));
}

export function lerPagamentos(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): Pagamento[] {
  const rows = db
    .prepare("SELECT * FROM pagamentos WHERE workspace_id = ? ORDER BY criado_em DESC")
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({ ...(r as unknown as Pagamento) }));
}

export function lerCardsProjeto(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): CardProjeto[] {
  const rows = db
    .prepare("SELECT * FROM cards_projeto WHERE workspace_id = ? ORDER BY criado_em DESC")
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({
    ...(r as unknown as CardProjeto),
    checklist_entregaveis: JSON.parse(String(r.checklist_entregaveis || "[]")),
    roadmap_construcao: JSON.parse(String(r.roadmap_construcao || "[]")),
    materiais_cliente_status: JSON.parse(String(r.materiais_cliente_status || "[]")),
    pacote_final_conteudo: r.pacote_final_conteudo
      ? JSON.parse(String(r.pacote_final_conteudo))
      : null,
  }));
}

export function lerAditivos(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): AditivoEscopo[] {
  const rows = db
    .prepare("SELECT * FROM aditivos_escopo WHERE workspace_id = ? ORDER BY criado_em DESC")
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({ ...(r as unknown as AditivoEscopo) }));
}

export function lerNotificacoes(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): Notificacao[] {
  const rows = db
    .prepare("SELECT * FROM notificacoes WHERE workspace_id = ? ORDER BY criado_em DESC")
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({
    ...(r as unknown as Notificacao),
    resolvida: Boolean(r.resolvida),
  }));
}

export function lerExecucoesAgente(
  db = getDb(),
  workspaceId = DEFAULT_WORKSPACE_ID
): ExecucaoAgente[] {
  const rows = db
    .prepare(
      "SELECT * FROM execucoes_agente WHERE workspace_id = ? ORDER BY criado_em DESC LIMIT 60"
    )
    .all(workspaceId) as Record<string, unknown>[];
  return rows.map((r) => ({
    ...(r as unknown as ExecucaoAgente),
    visivel_apenas_bastidores: Boolean(r.visivel_apenas_bastidores),
  }));
}

export function verificarLeadSuprimido(
  db: DatabaseSync,
  workspaceId: string,
  canal: TipoCanal,
  identificadorHash: string
): boolean {
  const row = db
    .prepare(
      "SELECT 1 as ok FROM supressao_global WHERE workspace_id = ? AND canal = ? AND identificador_hash = ?"
    )
    .get(workspaceId, canal, identificadorHash) as { ok?: number } | undefined;
  return Boolean(row?.ok);
}
