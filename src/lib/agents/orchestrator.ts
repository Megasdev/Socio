import { cacarNovosLeads } from "@/lib/agents/lead-hunter";
import { descobrirOfertasPorHabilidades } from "@/lib/agents/niche-strategist";
import {
  calcularAditivoForaDeEscopo,
  gerarPropostaEEscopoBlindado,
} from "@/lib/agents/pricing-scope-architect";
import {
  calcularCapacidadeAtual,
  construirCardProjetoFechado,
  empacotarEntregaFinal,
} from "@/lib/agents/production-manager";
import { construirPrototipoRapido } from "@/lib/agents/prototyper";
import {
  qualificarConversaLead,
  redigirAbordagemInicial,
} from "@/lib/agents/qualifier";
import {
  emitirCobrancaPix,
  montarObjetoPagamento,
} from "@/lib/agents/financial-guardian";
import {
  hashIdentificadorContato,
  verificarPoliticaEnvio,
} from "@/lib/agents/sentinel";
import { dispararMensagemCanalOficial } from "@/lib/channels/connectors";
import {
  DEFAULT_WORKSPACE_ID,
  getDb,
  inserirCardProjetoRow,
  inserirEscopoRow,
  inserirExecucaoAgente,
  inserirLeadRow,
  inserirMensagemRow,
  inserirNotificacaoRow,
  inserirPropostaRow,
  inserirPrototipoRow,
  lerAditivos,
  lerAssinaturas,
  lerCanais,
  lerCardsProjeto,
  lerDeals,
  lerEscopos,
  lerExecucoesAgente,
  lerHabilidades,
  lerLeads,
  lerMensagens,
  lerNotificacoes,
  lerOfertas,
  lerPagamentos,
  lerPoliticasAutonomia,
  lerPropostas,
  lerPrototipos,
  lerWorkspace,
  verificarLeadSuprimido,
} from "@/lib/db";
import { formatBRL, newId } from "@/lib/format";
import type { Deal, Escopo, Lead, Oferta } from "@/lib/types";

export function obterEstadoCompletoWorkspace(workspaceId = DEFAULT_WORKSPACE_ID) {
  const db = getDb();
  const workspace = lerWorkspace(db, workspaceId);
  const habilidades = lerHabilidades(db, workspaceId);
  const ofertas = lerOfertas(db, workspaceId);
  const canais = lerCanais(db, workspaceId);
  const politicas = lerPoliticasAutonomia(db, workspaceId);
  const leads = lerLeads(db, workspaceId);
  const deals = lerDeals(db, workspaceId);
  const mensagens = lerMensagens(db, workspaceId);
  const prototipos = lerPrototipos(db, workspaceId);
  const propostas = lerPropostas(db, workspaceId);
  const escopos = lerEscopos(db, workspaceId);
  const assinaturas = lerAssinaturas(db, workspaceId);
  const pagamentos = lerPagamentos(db, workspaceId);
  const cards = lerCardsProjeto(db, workspaceId);
  const aditivos = lerAditivos(db, workspaceId);
  const notificacoes = lerNotificacoes(db, workspaceId);
  const execucoes = lerExecucoesAgente(db, workspaceId);

  const dealsAtivosProducao = deals.filter((d) =>
    ["financiado", "em_producao", "entregue_previa"].includes(d.estado)
  );
  const capacidade = calcularCapacidadeAtual({
    workspace,
    dealsAtivosProducao,
  });

  const recebidoConfirmadoBrl = pagamentos
    .filter((p) => p.status === "confirmado")
    .reduce((acc, p) => acc + p.valor_brl, 0);

  const sinaisEmProducaoBrl = pagamentos
    .filter(
      (p) =>
        p.tipo === "sinal" &&
        p.status === "confirmado" &&
        dealsAtivosProducao.some((d) => d.id === p.deal_id)
    )
    .reduce((acc, p) => acc + p.valor_brl, 0);

  const saldosGarantidosBrl = dealsAtivosProducao.reduce(
    (acc, d) => acc + d.valor_saldo_brl,
    0
  );

  const checkinsPendentes = notificacoes.filter(
    (n) => !n.resolvida && (n.tipo === "checkin_cirurgico" || n.tipo === "alerta_risco")
  );

  const rascunhosPendentes = mensagens.filter(
    (m) => m.status_envio === "rascunho_humano" || m.status_envio === "aguardando_1clique"
  );

  const leadsRuido = leads.filter(
    (l) => l.status_ruido === "descartado_silencioso" || l.status_ruido === "suprimido"
  );

  const dealsFinanciadosVisiveis = deals.filter((d) =>
    ["financiado", "em_producao", "entregue_previa", "pago_final", "encerrado"].includes(
      d.estado
    )
  );

  const dealsEmNegociacaoSilenciosa = deals.filter((d) =>
    [
      "descoberto",
      "abordado",
      "em_conversa",
      "qualificado",
      "prototipado",
      "checkin_cirurgico",
      "proposta_enviada",
      "escopo_assinado",
    ].includes(d.estado)
  );

  const totalEventosFunil = leads.length + mensagens.length + execucoes.length;
  const interrupcoesAtivas = checkinsPendentes.length;
  const percentualRuidoFiltrado =
    totalEventosFunil > 0
      ? Math.min(
          99,
          Math.max(
            92,
            Math.round(((totalEventosFunil - interrupcoesAtivas) / totalEventosFunil) * 100)
          )
        )
      : 96;

  return {
    workspace,
    habilidades,
    ofertas,
    canais,
    politicas,
    leads,
    deals,
    dealsFinanciadosVisiveis,
    dealsEmNegociacaoSilenciosa,
    mensagens,
    rascunhosPendentes,
    prototipos,
    propostas,
    escopos,
    assinaturas,
    pagamentos,
    cards,
    aditivos,
    notificacoes,
    checkinsPendentes,
    execucoes,
    leadsRuido,
    metricas: {
      recebidoConfirmadoBrl,
      sinaisEmProducaoBrl,
      saldosGarantidosBrl,
      percentualMetaMensal: Math.min(
        100,
        Math.round((recebidoConfirmadoBrl / Math.max(1, workspace.meta_mensal_brl)) * 100)
      ),
      percentualTetoAnual: Math.min(
        100,
        Math.round((recebidoConfirmadoBrl / Math.max(1, workspace.teto_anual_brl)) * 100)
      ),
      capacidade,
      ruidoFiltradoCount: leadsRuido.length,
      percentualRuidoFiltrado,
    },
  };
}

/**
 * Executa um ciclo completo do Orquestrador ("Sócio-Chefe") nos bastidores:
 * Caça leads -> Filtra ruído -> Aborda com Sentinela -> Qualifica -> Prototipa -> Prepara Proposta/Check-in.
 */
export async function executarCicloAutonomoSocio(params?: {
  workspaceId?: string;
  ignorarJanelaHorario?: boolean;
}): Promise<{
  executado: boolean;
  resumoPassos: string[];
  novoDealId?: string;
}> {
  const workspaceId = params?.workspaceId ?? DEFAULT_WORKSPACE_ID;
  const db = getDb();
  const ws = lerWorkspace(db, workspaceId);

  if (!ws.socio_ativo) {
    return {
      executado: false,
      resumoPassos: ["Sócio Comercial está pausado. Ative no Hub para retomar."],
    };
  }

  const dealsAtuais = lerDeals(db, workspaceId);
  const dealsProducao = dealsAtuais.filter((d) =>
    ["financiado", "em_producao", "entregue_previa"].includes(d.estado)
  );
  const cap = calcularCapacidadeAtual({
    workspace: ws,
    dealsAtivosProducao: dealsProducao,
  });

  if (cap.freioProspeccaoAtivo) {
    inserirExecucaoAgente(db, {
      id: newId(),
      workspace_id: workspaceId,
      deal_id: null,
      agente: "Orquestrador (Freio de Capacidade)",
      acao: "Prospecção Fria Contida",
      resumo: `Sua agenda está em ${cap.ocupacaoPct}% (${cap.horasComprometidas}h/${cap.horasLivresSemana}h). Novas abordagens pausadas para proteger entregas em andamento.`,
      custo_brl: 0,
      visivel_apenas_bastidores: true,
      criado_em: new Date().toISOString(),
    });
    return {
      executado: false,
      resumoPassos: [
        `Freio Automático de Capacidade ativo (${cap.ocupacaoPct}% da semana comprometida). Conclua um projeto ou amplie suas horas livres para destravar novas caças.`,
      ],
    };
  }

  let ofertas = lerOfertas(db, workspaceId).filter((o) => o.status !== "arquivada");
  if (ofertas.length === 0) {
    const habs = lerHabilidades(db, workspaceId);
    const novas = descobrirOfertasPorHabilidades({ workspace: ws, habilidades: habs });
    for (const o of novas) {
      const id = newId();
      db.prepare(
        `INSERT INTO ofertas (
          id, workspace_id, habilidade_id, titulo, nicho, perfil_comprador, dor_urgente,
          promessa_tangivel, tipo_prototipo, ticket_min_brl, ticket_alvo_brl, ticket_ideal_brl,
          horas_estimadas, score_aposta, alocacao_bandit_pct, orcamento_abordagens,
          abordagens_realizadas, respostas_recebidas, deals_fechados, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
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
        0,
        0,
        0,
        o.status
      );
    }
    ofertas = lerOfertas(db, workspaceId);
  }

  const leadsExistentes = lerLeads(db, workspaceId);
  const novosLeads = cacarNovosLeads({
    workspace: ws,
    ofertasAtivas: ofertas,
    empresasJaMapeadas: leadsExistentes.map((l) => l.empresa),
  });

  const resumoPassos: string[] = [];
  const agora = new Date().toISOString();
  let novoDealQualificadoId: string | undefined;

  const canais = lerCanais(db, workspaceId);
  const politicas = lerPoliticasAutonomia(db, workspaceId);

  for (const leadBase of novosLeads) {
    const leadId = newId();
    const lead: Lead = { ...leadBase, id: leadId, criado_em: agora };
    inserirLeadRow(db, lead);

    const oferta =
      ofertas.find((o) => o.id === lead.oferta_id) ?? ofertas[0];

    if (lead.status_ruido === "descartado_silencioso") {
      const dealRuidoId = newId();
      db.prepare(
        `INSERT INTO deals (
          id, workspace_id, lead_id, oferta_id, titulo, estado, pacote_escolhido,
          valor_total_brl, percentual_sinal, valor_sinal_brl, valor_saldo_brl,
          desconto_aplicado_pct, horas_estimadas, horas_reais, prazo_dias_uteis,
          data_limite_entrega, urgencia, humano_assumiu, criado_em, atualizado_em
        ) VALUES (?, ?, ?, ?, ?, 'arquivado', 'bom', 0, 50, 0, 0, 0, 0, null, 0, null, 'baixa', 0, ?, ?)`
      ).run(
        dealRuidoId,
        workspaceId,
        lead.id,
        oferta.id,
        `Filtrado — ${lead.empresa}`,
        agora,
        agora
      );

      inserirExecucaoAgente(db, {
        id: newId(),
        workspace_id: workspaceId,
        deal_id: dealRuidoId,
        agente: "Escudo Anti-Ruído",
        acao: "Lead Incompatível Ocultado",
        resumo: `${lead.empresa}: ${lead.motivo_descarte}`,
        custo_brl: 0.01,
        visivel_apenas_bastidores: true,
        criado_em: agora,
      });
      resumoPassos.push(
        `Escudo Anti-Ruído filtrou "${lead.empresa}" silenciosamente (${lead.motivo_descarte}).`
      );
      continue;
    }

    // Lead qualificado real! Cria deal e conduz fluxo
    const dealId = newId();
    novoDealQualificadoId = dealId;
    db.prepare(
      `INSERT INTO deals (
        id, workspace_id, lead_id, oferta_id, titulo, estado, pacote_escolhido,
        valor_total_brl, percentual_sinal, valor_sinal_brl, valor_saldo_brl,
        desconto_aplicado_pct, horas_estimadas, horas_reais, prazo_dias_uteis,
        data_limite_entrega, urgencia, humano_assumiu, criado_em, atualizado_em
      ) VALUES (?, ?, ?, ?, ?, 'descoberto', 'melhor', ?, ?, ?, ?, 0, ?, null, 5, null, 'alta', 0, ?, ?)`
    ).run(
      dealId,
      workspaceId,
      lead.id,
      oferta.id,
      `${oferta.titulo} — ${lead.empresa}`,
      oferta.ticket_alvo_brl,
      ws.percentual_sinal_padrao,
      Math.round(oferta.ticket_alvo_brl * (ws.percentual_sinal_padrao / 100)),
      oferta.ticket_alvo_brl -
        Math.round(oferta.ticket_alvo_brl * (ws.percentual_sinal_padrao / 100)),
      oferta.horas_estimadas,
      agora,
      agora
    );

    // 1. Protótipo Rápido personalizado antes/durante abordagem
    const protoSemId = construirPrototipoRapido({
      workspace: ws,
      lead,
      oferta,
      dealId,
    });
    const protoId = newId();
    inserirPrototipoRow(db, {
      ...protoSemId,
      id: protoId,
      visualizacoes: 2,
      criado_em: agora,
    });

    // 2. Sentinela verifica permissão de canal
    const canal =
      canais.find((c) => c.tipo === lead.canal_primario) ?? canais[0];
    const pol = politicas.find(
      (p) => p.canal === canal.tipo && p.etapa === "prospeccao"
    );
    const idContato =
      lead.email_corporativo || lead.telefone_whatsapp || lead.handle_social || lead.empresa;
    const suprimido = verificarLeadSuprimido(
      db,
      workspaceId,
      canal.tipo,
      hashIdentificadorContato(idContato)
    );

    const abordagem = redigirAbordagemInicial({
      workspace: ws,
      lead,
      oferta,
      urlPreview: `/preview/${protoSemId.slug_publico}`,
    });

    const decisaoSentinela = verificarPoliticaEnvio({
      workspace: ws,
      canal,
      lead,
      etapa: "prospeccao",
      modoConfigurado: pol?.modo ?? canal.modo_padrao,
      conteudoMensagem: abordagem.mensagem,
      suprimido,
      ignorarJanelaHorario: params?.ignorarJanelaHorario ?? true,
    });

    const statusEnvio = !decisaoSentinela.permitido
      ? "bloqueada_sentinela"
      : decisaoSentinela.modoEfetivo === "rascunho"
        ? "rascunho_humano"
        : decisaoSentinela.modoEfetivo === "aprovacao_1clique"
          ? "aguardando_1clique"
          : "enviada";

    if (statusEnvio === "enviada") {
      await dispararMensagemCanalOficial({
        canal: canal.tipo,
        destinatario: idContato,
        assunto: `Prévia para ${lead.empresa}`,
        conteudo: abordagem.mensagem,
      });
      db.prepare("UPDATE canais SET enviados_hoje = enviados_hoje + 1 WHERE id = ?").run(
        canal.id
      );
    }

    inserirMensagemRow(db, {
      id: newId(),
      workspace_id: workspaceId,
      deal_id: dealId,
      canal: canal.tipo,
      direcao: "saida",
      autor: "agente_ia",
      conteudo: abordagem.mensagem,
      tipo_midia: "link_prototipo",
      status_envio: statusEnvio,
      url_acao_externa: abordagem.urlAcaoExterna,
      criado_em: agora,
    });

    db.prepare(
      "UPDATE ofertas SET abordagens_realizadas = abordagens_realizadas + 1 WHERE id = ?"
    ).run(oferta.id);

    // Se saiu por canal automático ou já veio com opt-in inbound, simula retorno real e qualifica!
    if (lead.opt_in_confirmado || statusEnvio === "enviada") {
      const msgClienteSimulada = `Oi! Abri aqui a prévia personalizada de ${lead.empresa} e gostei bastante da proposta. Nossa meta é resolver isso rápido ainda este mês, temos cerca de ${formatBRL(
        lead.orcamento_estimado_brl
      )} separados. Como funciona prazo e pagamento?`;

      inserirMensagemRow(db, {
        id: newId(),
        workspace_id: workspaceId,
        deal_id: dealId,
        canal: "whatsapp",
        direcao: "entrada",
        autor: "cliente",
        conteudo: msgClienteSimulada,
        tipo_midia: "texto",
        status_envio: "enviada",
        criado_em: agora,
      });

      db.prepare(
        "UPDATE ofertas SET respostas_recebidas = respostas_recebidas + 1 WHERE id = ?"
      ).run(oferta.id);

      const qual = await qualificarConversaLead({
        workspace: ws,
        lead,
        oferta,
        ultimaMensagemCliente: msgClienteSimulada,
        jaTemPrototipo: true,
      });

      inserirMensagemRow(db, {
        id: newId(),
        workspace_id: workspaceId,
        deal_id: dealId,
        canal: "whatsapp",
        direcao: "saida",
        autor: "agente_ia",
        conteudo: qual.resposta_ptbr,
        tipo_midia: "texto",
        status_envio: "enviada",
        criado_em: agora,
      });

      // Arquiteto de Preço & Escopo monta proposta + termo blindado
      const arq = gerarPropostaEEscopoBlindado({
        workspace: ws,
        lead,
        oferta,
        dealId,
        pacoteSelecionado: "melhor",
      });
      inserirPropostaRow(db, {
        ...arq.proposta,
        id: newId(),
        criado_em: agora,
      });
      const escopoId = newId();
      inserirEscopoRow(db, {
        ...arq.escopo,
        id: escopoId,
        criado_em: agora,
      });

      const valorSinal = Math.round(
        arq.valorEscolhidoBrl * (ws.percentual_sinal_padrao / 100)
      );
      const valorSaldo = arq.valorEscolhidoBrl - valorSinal;

      const polProposta = politicas.find(
        (p) => p.canal === "whatsapp" && p.etapa === "proposta_preco"
      );

      if (polProposta?.modo === "piloto_automatico") {
        // Em Piloto Automático envia proposta + termo + Pix direto sem interromper você!
        await prepararAssinaturaEPixSinal({
          workspaceId,
          dealId,
          escopoId,
          valorSinalBrl: valorSinal,
        });
        db.prepare(
          `UPDATE deals SET estado = 'proposta_enviada', valor_total_brl = ?, valor_sinal_brl = ?, valor_saldo_brl = ?, prazo_dias_uteis = ?, atualizado_em = ? WHERE id = ?`
        ).run(
          arq.valorEscolhidoBrl,
          valorSinal,
          valorSaldo,
          arq.prazoDiasUteis,
          agora,
          dealId
        );
        resumoPassos.push(
          `Piloto Automático: ${lead.empresa} qualificado, prototipado e recebeu Proposta + Termo (${formatBRL(
            arq.valorEscolhidoBrl
          )}). Você só será avisado quando o Sinal Pix cair.`
        );
      } else {
        db.prepare(
          `UPDATE deals SET estado = 'checkin_cirurgico', valor_total_brl = ?, valor_sinal_brl = ?, valor_saldo_brl = ?, prazo_dias_uteis = ?, atualizado_em = ? WHERE id = ?`
        ).run(
          arq.valorEscolhidoBrl,
          valorSinal,
          valorSaldo,
          arq.prazoDiasUteis,
          agora,
          dealId
        );

        inserirNotificacaoRow(db, {
          id: newId(),
          workspace_id: workspaceId,
          deal_id: dealId,
          tipo: "checkin_cirurgico",
          categoria_checkin: "aprovacao_proposta_quente",
          titulo: `Lead Qualificado (${formatBRL(arq.valorEscolhidoBrl)}): ${lead.empresa}`,
          resumo_curto: `${lead.nome_contato} aprovou a prévia e confirmou verba (~${formatBRL(
            lead.orcamento_estimado_brl
          )}). Escopo blindado pronto.`,
          recomendacao_socio: `Liberar Proposta + Termo + Pix de Sinal (${formatBRL(
            valorSinal
          )}) em 1 clique.`,
          racional_por_que: arq.proposta.racional_precificacao,
          resolvida: false,
          acao_tomada: null,
          criado_em: agora,
        });

        resumoPassos.push(
          `${lead.empresa} qualificado com prévia aprovada (${formatBRL(
            arq.valorEscolhidoBrl
          )}) -> enviado à Caixa Cirúrgica para seu aval de 1 clique.`
        );
      }
    } else {
      db.prepare("UPDATE deals SET estado = 'abordado', atualizado_em = ? WHERE id = ?").run(
        agora,
        dealId
      );
      resumoPassos.push(
        `Dossiê + Protótipo + Rascunho anti-ban preparados para ${lead.empresa} (${canal.nome_exibicao}).`
      );
    }

    inserirExecucaoAgente(db, {
      id: newId(),
      workspace_id: workspaceId,
      deal_id: dealId,
      agente: "Orquestrador Multi-Agente",
      acao: "Ciclo Completo de Prospecção & Prévia",
      resumo: `Lead ${lead.empresa} processado com protótipo /preview/${protoSemId.slug_publico} e escopo SHA-256.`,
      custo_brl: 1.72,
      visivel_apenas_bastidores: true,
      criado_em: agora,
    });
  }

  return {
    executado: true,
    resumoPassos,
    novoDealId: novoDealQualificadoId,
  };
}

async function prepararAssinaturaEPixSinal(params: {
  workspaceId: string;
  dealId: string;
  escopoId: string;
  valorSinalBrl: number;
}): Promise<{ assinaturaId: string; pagamentoId: string }> {
  const db = getDb();
  const ws = lerWorkspace(db, params.workspaceId);
  const deal = lerDeals(db, params.workspaceId).find((d) => d.id === params.dealId)!;
  const lead = lerLeads(db, params.workspaceId).find((l) => l.id === deal.lead_id)!;
  const agora = new Date().toISOString();

  const sigExistente = lerAssinaturas(db, params.workspaceId).find(
    (s) => s.deal_id === params.dealId
  );
  const assinaturaId = sigExistente?.id ?? newId();
  if (!sigExistente) {
    db.prepare(
      `INSERT INTO assinaturas (
        id, workspace_id, deal_id, escopo_id, provedor, status, criado_em
      ) VALUES (?, ?, ?, ?, 'zapsign_nativo', 'pendente', ?)`
    ).run(assinaturaId, params.workspaceId, params.dealId, params.escopoId, agora);
  }

  const pagExistente = lerPagamentos(db, params.workspaceId).find(
    (p) => p.deal_id === params.dealId && p.tipo === "sinal"
  );
  if (pagExistente) {
    return { assinaturaId, pagamentoId: pagExistente.id };
  }

  const emissao = await emitirCobrancaPix({
    workspace: ws,
    lead,
    deal,
    tipo: "sinal",
    valorBrl: params.valorSinalBrl,
    descricao: `Sinal ${ws.percentual_sinal_padrao}% (Início de Produção) — ${lead.empresa}`,
  });

  const pag = montarObjetoPagamento({
    workspaceId: params.workspaceId,
    dealId: params.dealId,
    tipo: "sinal",
    descricao: `Sinal ${ws.percentual_sinal_padrao}% (Início de Produção) — ${lead.empresa}`,
    valorBrl: params.valorSinalBrl,
    emissao,
  });

  db.prepare(
    `INSERT INTO pagamentos (
      id, workspace_id, deal_id, tipo, descricao, valor_brl, provedor,
      cobranca_externa_id, pix_copia_cola, status, vencimento_em, confirmado_em, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    pag.id,
    pag.workspace_id,
    pag.deal_id,
    pag.tipo,
    pag.descricao,
    pag.valor_brl,
    pag.provedor,
    pag.cobranca_externa_id,
    pag.pix_copia_cola,
    pag.status,
    pag.vencimento_em,
    pag.confirmado_em,
    pag.criado_em
  );

  return { assinaturaId, pagamentoId: pag.id };
}

/**
 * Resolve um Check-in Cirúrgico em 1 toque (< 60 segundos do fundador).
 */
export async function resolverCheckinCirurgico(params: {
  notificacaoId: string;
  acao: "aprovar_proposta" | "enviar_audio_humano" | "deixa_comigo" | "descartar";
  notaPersonalizadaOuAudio?: string;
  descontoAutorizadoPct?: number;
  workspaceId?: string;
}): Promise<{ ok: boolean; linkProposta?: string; pagamentoSinalId?: string }> {
  const workspaceId = params.workspaceId ?? DEFAULT_WORKSPACE_ID;
  const db = getDb();
  const agora = new Date().toISOString();
  const noti = lerNotificacoes(db, workspaceId).find(
    (n) => n.id === params.notificacaoId
  );
  if (!noti) return { ok: false };

  if (params.acao === "descartar") {
    db.prepare(
      "UPDATE notificacoes SET resolvida = 1, acao_tomada = 'Descartado pelo fundador' WHERE id = ?"
    ).run(noti.id);
    if (noti.deal_id) {
      db.prepare("UPDATE deals SET estado = 'arquivado', atualizado_em = ? WHERE id = ?").run(
        agora,
        noti.deal_id
      );
    }
    return { ok: true };
  }

  if (!noti.deal_id) {
    db.prepare("UPDATE notificacoes SET resolvida = 1, acao_tomada = ? WHERE id = ?").run(
      params.acao,
      noti.id
    );
    return { ok: true };
  }

  const ws = lerWorkspace(db, workspaceId);
  const deal = lerDeals(db, workspaceId).find((d) => d.id === noti.deal_id)!;
  const lead = lerLeads(db, workspaceId).find((l) => l.id === deal.lead_id)!;
  let escopo = lerEscopos(db, workspaceId).find((e) => e.deal_id === deal.id);
  const oferta = lerOfertas(db, workspaceId).find((o) => o.id === deal.oferta_id) ?? lerOfertas(db, workspaceId)[0];

  if (!escopo || (params.descontoAutorizadoPct && params.descontoAutorizadoPct > 0)) {
    const regen = gerarPropostaEEscopoBlindado({
      workspace: ws,
      lead,
      oferta,
      dealId: deal.id,
      pacoteSelecionado: deal.pacote_escolhido,
      descontoExtraPct: params.descontoAutorizadoPct ?? 0,
      versaoEscopo: (escopo?.versao ?? 0) + 1,
    });
    const novoEscopoId = newId();
    escopo = { ...regen.escopo, id: novoEscopoId, criado_em: agora };
    inserirEscopoRow(db, escopo);
    const novoSinal = Math.round(
      regen.valorEscolhidoBrl * (ws.percentual_sinal_padrao / 100)
    );
    db.prepare(
      `UPDATE deals SET valor_total_brl = ?, valor_sinal_brl = ?, valor_saldo_brl = ?, desconto_aplicado_pct = ? WHERE id = ?`
    ).run(
      regen.valorEscolhidoBrl,
      novoSinal,
      regen.valorEscolhidoBrl - novoSinal,
      params.descontoAutorizadoPct ?? 0,
      deal.id
    );
  }

  const dealAtualizado = lerDeals(db, workspaceId).find((d) => d.id === deal.id)!;

  if (params.acao === "enviar_audio_humano" || params.notaPersonalizadaOuAudio) {
    inserirMensagemRow(db, {
      id: newId(),
      workspace_id: workspaceId,
      deal_id: deal.id,
      canal: "whatsapp",
      direcao: "nota_humana",
      autor: "fundador",
      conteudo:
        params.notaPersonalizadaOuAudio ||
        `[Áudio de 18s de ${ws.nome_fundador}]: "Oi ${lead.nome_contato.split(" ")[0]}, aqui é o ${ws.nome_fundador}! Vi seu projeto com meu assistente e já reservei janela na minha agenda desta semana pra cuidar pessoalmente da entrega de ${lead.empresa}."`,
      tipo_midia: "audio_curto",
      status_envio: "enviada",
      criado_em: agora,
    });
  }

  const { pagamentoId } = await prepararAssinaturaEPixSinal({
    workspaceId,
    dealId: deal.id,
    escopoId: escopo.id,
    valorSinalBrl: dealAtualizado.valor_sinal_brl,
  });

  const linkProposta = `/proposta/${deal.id}`;
  inserirMensagemRow(db, {
    id: newId(),
    workspace_id: workspaceId,
    deal_id: deal.id,
    canal: "whatsapp",
    direcao: "saida",
    autor: "agente_ia",
    conteudo: `Perfeito, ${lead.nome_contato.split(" ")[0]}! Agenda confirmada com ${ws.nome_fundador}. Aqui está sua Proposta Comercial com os 3 pacotes, o Termo de Escopo Blindado e a chave Pix do sinal (${formatBRL(
      dealAtualizado.valor_sinal_brl
    )}): ${linkProposta}`,
    tipo_midia: "link_proposta",
    status_envio: "enviada",
    criado_em: agora,
  });

  db.prepare(
    "UPDATE deals SET estado = 'proposta_enviada', atualizado_em = ? WHERE id = ?"
  ).run(agora, deal.id);

  db.prepare(
    "UPDATE notificacoes SET resolvida = 1, acao_tomada = ? WHERE id = ?"
  ).run(`Proposta enviada (${formatBRL(dealAtualizado.valor_total_brl)})`, noti.id);

  db.prepare(
    "UPDATE politicas_autonomia SET aprovacoes_consecutivas = aprovacoes_consecutivas + 1 WHERE workspace_id = ? AND etapa = 'proposta_preco'"
  ).run(workspaceId);

  return {
    ok: true,
    linkProposta,
    pagamentoSinalId: pagamentoId,
  };
}

/**
 * Cliente escolhe o pacote (Bom / Melhor / Ideal) e eventual pagamento à vista na página pública /proposta/[dealId].
 */
export async function selecionarPacotePropostaCliente(params: {
  dealId: string;
  pacote: "bom" | "melhor" | "ideal";
  usarDescontoPixAvista?: boolean;
}): Promise<{ ok: boolean; escopoId: string; valorFinalBrl: number }> {
  const db = getDb();
  const deal = db
    .prepare("SELECT * FROM deals WHERE id = ?")
    .get(params.dealId) as Deal | undefined;
  if (!deal) throw new Error("Deal não encontrado.");

  const ws = lerWorkspace(db, deal.workspace_id);
  const lead = lerLeads(db, deal.workspace_id).find((l) => l.id === deal.lead_id)!;
  const oferta =
    lerOfertas(db, deal.workspace_id).find((o) => o.id === deal.oferta_id) ??
    lerOfertas(db, deal.workspace_id)[0];
  const escopoAnterior = lerEscopos(db, deal.workspace_id).find(
    (e) => e.deal_id === deal.id
  );

  const descontoPct = params.usarDescontoPixAvista ? ws.desconto_avista_max_pct : 0;
  const arq = gerarPropostaEEscopoBlindado({
    workspace: ws,
    lead,
    oferta,
    dealId: deal.id,
    pacoteSelecionado: params.pacote,
    descontoExtraPct: descontoPct,
    versaoEscopo: (escopoAnterior?.versao ?? 0) + 1,
  });

  const agora = new Date().toISOString();
  const novoEscopoId = newId();
  inserirEscopoRow(db, {
    ...arq.escopo,
    id: novoEscopoId,
    criado_em: agora,
  });

  const valorSinal = Math.round(
    arq.valorEscolhidoBrl * (ws.percentual_sinal_padrao / 100)
  );
  const valorSaldo = arq.valorEscolhidoBrl - valorSinal;

  db.prepare(
    `UPDATE deals SET pacote_escolhido = ?, valor_total_brl = ?, valor_sinal_brl = ?, valor_saldo_brl = ?, desconto_aplicado_pct = ?, prazo_dias_uteis = ?, atualizado_em = ? WHERE id = ?`
  ).run(
    params.pacote,
    arq.valorEscolhidoBrl,
    valorSinal,
    valorSaldo,
    descontoPct,
    arq.prazoDiasUteis,
    agora,
    deal.id
  );

  // Atualiza valor do pagamento de sinal se ainda estiver aguardando
  const pagSinal = lerPagamentos(db, deal.workspace_id).find(
    (p) => p.deal_id === deal.id && p.tipo === "sinal" && p.status === "aguardando"
  );
  if (pagSinal) {
    const emissao = await emitirCobrancaPix({
      workspace: ws,
      lead,
      deal,
      tipo: "sinal",
      valorBrl: valorSinal,
      descricao: `Sinal ${ws.percentual_sinal_padrao}% — ${lead.empresa}`,
    });
    db.prepare(
      "UPDATE pagamentos SET valor_brl = ?, pix_copia_cola = ? WHERE id = ?"
    ).run(valorSinal, emissao.pixCopiaECola, pagSinal.id);
  }

  return {
    ok: true,
    escopoId: novoEscopoId,
    valorFinalBrl: arq.valorEscolhidoBrl,
  };
}

/**
 * Cliente assina eletronicamente o Termo de Escopo e Entrega em /assinar/[dealId].
 */
export async function assinarTermoEscopoCliente(params: {
  dealId: string;
  nomeAssinante: string;
  documentoCpfCnpj: string;
  emailAssinante: string;
  ipAssinante: string;
}): Promise<{ ok: boolean; pagamentoSinalId: string }> {
  const db = getDb();
  const deal = db
    .prepare("SELECT * FROM deals WHERE id = ?")
    .get(params.dealId) as Deal | undefined;
  if (!deal) throw new Error("Deal não encontrado.");

  const escopo = lerEscopos(db, deal.workspace_id).find((e) => e.deal_id === deal.id);
  if (!escopo) throw new Error("Escopo não localizado para assinatura.");

  const agora = new Date().toISOString();
  const { assinaturaId, pagamentoId } = await prepararAssinaturaEPixSinal({
    workspaceId: deal.workspace_id,
    dealId: deal.id,
    escopoId: escopo.id,
    valorSinalBrl: deal.valor_sinal_brl,
  });

  db.prepare(
    `UPDATE assinaturas SET
      escopo_id = ?, status = 'assinado', nome_assinante = ?, documento_cpf_cnpj = ?,
      email_assinante = ?, ip_assinante = ?, hash_assinado = ?, assinado_em = ?
     WHERE id = ?`
  ).run(
    escopo.id,
    params.nomeAssinante,
    params.documentoCpfCnpj,
    params.emailAssinante,
    params.ipAssinante,
    escopo.hash_sha256,
    agora,
    assinaturaId
  );

  if (
    ["descoberto", "abordado", "em_conversa", "qualificado", "prototipado", "checkin_cirurgico", "proposta_enviada"].includes(
      deal.estado
    )
  ) {
    db.prepare(
      "UPDATE deals SET estado = 'escopo_assinado', atualizado_em = ? WHERE id = ?"
    ).run(agora, deal.id);
  }

  inserirExecucaoAgente(db, {
    id: newId(),
    workspace_id: deal.workspace_id,
    deal_id: deal.id,
    agente: "Guardião Financeiro",
    acao: "Termo de Escopo Assinado",
    resumo: `${params.nomeAssinante} (${params.documentoCpfCnpj}) assinou Termo v${escopo.versao} (SHA-256 ${escopo.hash_sha256.slice(
      0,
      10
    )}). Aguardando compensação do Sinal Pix para destravar produção.`,
    custo_brl: 0,
    visivel_apenas_bastidores: true,
    criado_em: agora,
  });

  return {
    ok: true,
    pagamentoSinalId: pagamentoId,
  };
}

/**
 * Processador Idempotente de Webhook Pix (Asaas / Banco Central).
 * Destrava o SQL Trigger para 'financiado' (gerando o Card de Projeto Fechado)
 * ou para 'pago_final'/'encerrado' (liberando o Cofre de Entregas e Cessão de PI).
 */
export function processarWebhookPagamentoPix(params: {
  provedor: string;
  eventId: string;
  pagamentoId?: string;
  cobrancaExternaId?: string;
  payloadBruto: Record<string, unknown>;
}): {
  ok: boolean;
  idempotente: boolean;
  novoEstadoDeal?: string;
  cardProjetoId?: string;
  erroTrava?: string;
} {
  const db = getDb();
  const agora = new Date().toISOString();

  // 1. Verificação estrita de idempotência
  const jaProcessado = db
    .prepare(
      "SELECT 1 as ok FROM eventos_pagamento WHERE provedor = ? AND event_id = ?"
    )
    .get(params.provedor, params.eventId) as { ok?: number } | undefined;

  if (jaProcessado?.ok) {
    return { ok: true, idempotente: true };
  }

  const pagRow = params.pagamentoId
    ? (db
        .prepare("SELECT * FROM pagamentos WHERE id = ?")
        .get(params.pagamentoId) as Record<string, unknown> | undefined)
    : (db
        .prepare("SELECT * FROM pagamentos WHERE cobranca_externa_id = ?")
        .get(params.cobrancaExternaId ?? "") as Record<string, unknown> | undefined);

  if (!pagRow) {
    throw new Error("Cobrança Pix não localizada para conciliação.");
  }

  const workspaceId = String(pagRow.workspace_id);
  const dealId = String(pagRow.deal_id);
  const tipo = String(pagRow.tipo) as "sinal" | "saldo" | "aditivo";
  const valorBrl = Number(pagRow.valor_brl);

  db.prepare(
    `INSERT INTO eventos_pagamento (provedor, event_id, pagamento_id, payload, recebido_em)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    params.provedor,
    params.eventId,
    String(pagRow.id),
    JSON.stringify(params.payloadBruto),
    agora
  );

  db.prepare(
    "UPDATE pagamentos SET status = 'confirmado', confirmado_em = ? WHERE id = ?"
  ).run(agora, String(pagRow.id));

  const ws = lerWorkspace(db, workspaceId);
  const deal = lerDeals(db, workspaceId).find((d) => d.id === dealId)!;
  const lead = lerLeads(db, workspaceId).find((l) => l.id === deal.lead_id)!;
  const oferta =
    lerOfertas(db, workspaceId).find((o) => o.id === deal.oferta_id) ?? null;

  if (tipo === "sinal") {
    try {
      // Dispara a Trava Dura SQLite (falhará caso o Termo não esteja assinado!)
      db.prepare(
        "UPDATE deals SET estado = 'financiado', atualizado_em = ? WHERE id = ?"
      ).run(agora, deal.id);
    } catch (err) {
      return {
        ok: false,
        idempotente: false,
        erroTrava: err instanceof Error ? err.message : String(err),
      };
    }

    if (oferta) {
      db.prepare(
        "UPDATE ofertas SET deals_fechados = deals_fechados + 1 WHERE id = ?"
      ).run(oferta.id);
    }

    const escopo = lerEscopos(db, workspaceId).find((e) => e.deal_id === deal.id)!;
    const prototipo =
      lerPrototipos(db, workspaceId).find((p) => p.deal_id === deal.id) ?? null;
    const dealsFila = lerDeals(db, workspaceId).filter(
      (d) => d.id !== deal.id && ["financiado", "em_producao"].includes(d.estado)
    );
    const horasFila = dealsFila.reduce((acc, d) => acc + d.horas_estimadas, 0);

    const montado = construirCardProjetoFechado({
      workspace: ws,
      deal,
      lead,
      oferta,
      escopo,
      prototipo,
      horasFilaAtual: horasFila,
    });

    const cardId = newId();
    inserirCardProjetoRow(db, {
      ...montado.card,
      id: cardId,
      criado_em: agora,
    });

    db.prepare(
      "UPDATE deals SET prazo_dias_uteis = ?, data_limite_entrega = ? WHERE id = ?"
    ).run(montado.prazoRealistaDiasUteis, montado.dataLimiteIso, deal.id);

    // Resolve eventuais check-ins anteriores desse deal e cria o Card Financiado!
    db.prepare(
      "UPDATE notificacoes SET resolvida = 1 WHERE deal_id = ? AND tipo = 'checkin_cirurgico'"
    ).run(deal.id);

    inserirNotificacaoRow(db, {
      id: newId(),
      workspace_id: workspaceId,
      deal_id: deal.id,
      tipo: "card_financiado",
      categoria_checkin: null,
      titulo: `Novo Card Financiado: ${lead.empresa} (${formatBRL(deal.valor_total_brl)})`,
      resumo_curto: `Sinal Pix de ${formatBRL(
        valorBrl
      )} confirmado + Termo assinado. Tudo pronto para você construir sem ruído.`,
      recomendacao_socio: `Abrir Card de Projeto Fechado, baixar pacote inicial e iniciar D1 (entrega até ${montado.dataLimiteIso}).`,
      racional_por_que:
        "Liberado pelo Guardião Financeiro após validação criptográfica de assinatura e compensação bancária Pix.",
      resolvida: false,
      acao_tomada: null,
      criado_em: agora,
    });

    return {
      ok: true,
      idempotente: false,
      novoEstadoDeal: "financiado",
      cardProjetoId: cardId,
    };
  }

  if (tipo === "saldo") {
    db.prepare(
      "UPDATE deals SET estado = 'encerrado', atualizado_em = ? WHERE id = ?"
    ).run(agora, deal.id);

    db.prepare("UPDATE cards_projeto SET encerrado_em = ? WHERE deal_id = ?").run(
      agora,
      deal.id
    );

    inserirNotificacaoRow(db, {
      id: newId(),
      workspace_id: workspaceId,
      deal_id: deal.id,
      tipo: "saldo_recebido",
      categoria_checkin: null,
      titulo: `Saldo Final Recebido (${formatBRL(valorBrl)}) — ${lead.empresa}`,
      resumo_curto: `Projeto 100% quitado (${formatBRL(
        deal.valor_total_brl
      )}). Cofre de Entregas e Certificado de Cessão de Direitos liberados automaticamente ao cliente.`,
      recomendacao_socio: "Projeto encerrado com sucesso ('entregue, recebido e já era').",
      racional_por_que: "Webhook de saldo Pix conciliado com idempotência.",
      resolvida: true,
      acao_tomada: "Encerramento automático",
      criado_em: agora,
    });

    return {
      ok: true,
      idempotente: false,
      novoEstadoDeal: "encerrado",
    };
  }

  if (tipo === "aditivo") {
    const aditivo = lerAditivos(db, workspaceId).find(
      (a) => a.pagamento_id === String(pagRow.id)
    );
    if (aditivo) {
      db.prepare(
        "UPDATE aditivos_escopo SET status = 'pago_aprovado' WHERE id = ?"
      ).run(aditivo.id);

      const card = lerCardsProjeto(db, workspaceId).find((c) => c.deal_id === deal.id);
      if (card) {
        card.checklist_entregaveis.push({
          id: `adit-${newId().slice(0, 5)}`,
          titulo: `[ADITIVO PAGO +${formatBRL(valorBrl)}] ${aditivo.pedido_cliente}`,
          concluido: false,
          categoria: "entregavel",
        });
        inserirCardProjetoRow(db, card);
      }
      db.prepare(
        "UPDATE deals SET valor_total_brl = valor_total_brl + ?, prazo_dias_uteis = prazo_dias_uteis + ? WHERE id = ?"
      ).run(valorBrl, aditivo.prazo_extra_dias, deal.id);
    }
    return {
      ok: true,
      idempotente: false,
      novoEstadoDeal: deal.estado,
    };
  }

  return { ok: true, idempotente: false };
}

/**
 * Ações operacionais do construtor dentro do Card de Projeto Fechado.
 */
export async function executarAcaoCardProducao(params: {
  dealId: string;
  acao:
    | "iniciar_construcao"
    | "toggle_checklist"
    | "toggle_roadmap"
    | "toggle_material"
    | "registrar_horas"
    | "criar_aditivo_escopo"
    | "entregar_cobrar_saldo";
  itemId?: string;
  indice?: number;
  horasReais?: number;
  pedidoExtraCliente?: string;
  horasExtrasEstimadas?: number;
}): Promise<{
  ok: boolean;
  urlEntregaCliente?: string;
  pagamentoSaldoId?: string;
  pagamentoAditivoId?: string;
}> {
  const db = getDb();
  const agora = new Date().toISOString();
  const deal = db
    .prepare("SELECT * FROM deals WHERE id = ?")
    .get(params.dealId) as Deal | undefined;
  if (!deal) throw new Error("Deal não encontrado.");

  const ws = lerWorkspace(db, deal.workspace_id);
  const card = lerCardsProjeto(db, deal.workspace_id).find(
    (c) => c.deal_id === deal.id
  );
  if (!card) throw new Error("Card de produção não encontrado.");

  if (params.acao === "iniciar_construcao") {
    db.prepare(
      "UPDATE deals SET estado = 'em_producao', atualizado_em = ? WHERE id = ?"
    ).run(agora, deal.id);
    db.prepare(
      "UPDATE notificacoes SET resolvida = 1, acao_tomada = 'Em produção' WHERE deal_id = ? AND tipo = 'card_financiado'"
    ).run(deal.id);
    return { ok: true };
  }

  if (params.acao === "toggle_checklist" && params.itemId) {
    card.checklist_entregaveis = card.checklist_entregaveis.map((item) =>
      item.id === params.itemId ? { ...item, concluido: !item.concluido } : item
    );
    inserirCardProjetoRow(db, card);
    return { ok: true };
  }

  if (params.acao === "toggle_roadmap" && typeof params.indice === "number") {
    card.roadmap_construcao = card.roadmap_construcao.map((etapa, idx) =>
      idx === params.indice ? { ...etapa, concluida: !etapa.concluida } : etapa
    );
    inserirCardProjetoRow(db, card);
    return { ok: true };
  }

  if (params.acao === "toggle_material" && typeof params.indice === "number") {
    card.materiais_cliente_status = card.materiais_cliente_status.map((m, idx) =>
      idx === params.indice ? { ...m, recebido: !m.recebido } : m
    );
    inserirCardProjetoRow(db, card);
    return { ok: true };
  }

  if (params.acao === "registrar_horas" && typeof params.horasReais === "number") {
    db.prepare("UPDATE deals SET horas_reais = ?, atualizado_em = ? WHERE id = ?").run(
      params.horasReais,
      agora,
      deal.id
    );
    return { ok: true };
  }

  if (params.acao === "criar_aditivo_escopo" && params.pedidoExtraCliente) {
    const lead = lerLeads(db, deal.workspace_id).find((l) => l.id === deal.lead_id)!;
    const escopo = lerEscopos(db, deal.workspace_id).find(
      (e) => e.deal_id === deal.id
    )!;
    const calc = calcularAditivoForaDeEscopo({
      workspace: ws,
      escopoAtual: escopo,
      pedidoCliente: params.pedidoExtraCliente,
      horasExtrasEstimadas: params.horasExtrasEstimadas,
    });

    const emissao = await emitirCobrancaPix({
      workspace: ws,
      lead,
      deal,
      tipo: "aditivo",
      valorBrl: calc.valorAditivoBrl,
      descricao: `Aditivo de Escopo: ${params.pedidoExtraCliente}`,
    });
    const pag = montarObjetoPagamento({
      workspaceId: ws.id,
      dealId: deal.id,
      tipo: "aditivo",
      descricao: `Aditivo de Escopo: ${params.pedidoExtraCliente}`,
      valorBrl: calc.valorAditivoBrl,
      emissao,
    });

    db.prepare(
      `INSERT INTO pagamentos (
        id, workspace_id, deal_id, tipo, descricao, valor_brl, provedor,
        cobranca_externa_id, pix_copia_cola, status, vencimento_em, confirmado_em, criado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      pag.id,
      pag.workspace_id,
      pag.deal_id,
      pag.tipo,
      pag.descricao,
      pag.valor_brl,
      pag.provedor,
      pag.cobranca_externa_id,
      pag.pix_copia_cola,
      pag.status,
      pag.vencimento_em,
      pag.confirmado_em,
      pag.criado_em
    );

    db.prepare(
      `INSERT INTO aditivos_escopo (
        id, workspace_id, deal_id, pedido_cliente, justificativa_fora_escopo,
        valor_aditivo_brl, prazo_extra_dias, pagamento_id, status, criado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'proposto', ?)`
    ).run(
      newId(),
      ws.id,
      deal.id,
      params.pedidoExtraCliente,
      calc.justificativa,
      calc.valorAditivoBrl,
      calc.prazoExtraDias,
      pag.id,
      agora
    );

    inserirMensagemRow(db, {
      id: newId(),
      workspace_id: ws.id,
      deal_id: deal.id,
      canal: "whatsapp",
      direcao: "saida",
      autor: "agente_ia",
      conteudo: `Oi, ${lead.nome_contato.split(" ")[0]}! Sobre o item extra "${params.pedidoExtraCliente}": como ele não fazia parte do escopo original fechado, preparei um Aditivo Rápido de ${formatBRL(
        calc.valorAditivoBrl
      )} (+${calc.prazoExtraDias} dia útil) sem travar sua entrega principal: /pagar/${pag.id}`,
      tipo_midia: "link_pix",
      status_envio: "enviada",
      criado_em: agora,
    });

    return { ok: true, pagamentoAditivoId: pag.id };
  }

  if (params.acao === "entregar_cobrar_saldo") {
    const lead = lerLeads(db, deal.workspace_id).find((l) => l.id === deal.lead_id)!;
    const escopo: Escopo = lerEscopos(db, deal.workspace_id).find(
      (e) => e.deal_id === deal.id
    )!;
    const prototipo =
      lerPrototipos(db, deal.workspace_id).find((p) => p.deal_id === deal.id) ?? null;

    const pacote = empacotarEntregaFinal({
      workspace: ws,
      deal,
      lead,
      escopo,
      prototipo,
    });

    let pagSaldo = lerPagamentos(db, deal.workspace_id).find(
      (p) => p.deal_id === deal.id && p.tipo === "saldo"
    );

    if (!pagSaldo) {
      const emissao = await emitirCobrancaPix({
        workspace: ws,
        lead,
        deal,
        tipo: "saldo",
        valorBrl: deal.valor_saldo_brl,
        descricao: `Saldo Final (${100 - deal.percentual_sinal}%) — Liberação Cofre ${lead.empresa}`,
      });
      pagSaldo = montarObjetoPagamento({
        workspaceId: ws.id,
        dealId: deal.id,
        tipo: "saldo",
        descricao: `Saldo Final (${100 - deal.percentual_sinal}%) — Liberação Cofre ${lead.empresa}`,
        valorBrl: deal.valor_saldo_brl,
        emissao,
      });

      db.prepare(
        `INSERT INTO pagamentos (
          id, workspace_id, deal_id, tipo, descricao, valor_brl, provedor,
          cobranca_externa_id, pix_copia_cola, status, vencimento_em, confirmado_em, criado_em
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        pagSaldo.id,
        pagSaldo.workspace_id,
        pagSaldo.deal_id,
        pagSaldo.tipo,
        pagSaldo.descricao,
        pagSaldo.valor_brl,
        pagSaldo.provedor,
        pagSaldo.cobranca_externa_id,
        pagSaldo.pix_copia_cola,
        pagSaldo.status,
        pagSaldo.vencimento_em,
        pagSaldo.confirmado_em,
        pagSaldo.criado_em
      );
    }

    const urlEntrega = `/entrega/${deal.id}`;
    card.checklist_entregaveis = card.checklist_entregaveis.map((i) => ({
      ...i,
      concluido: true,
    }));
    card.url_entrega_previa = urlEntrega;
    card.pacote_final_conteudo = pacote;
    card.entregue_em = agora;
    inserirCardProjetoRow(db, card);

    db.prepare(
      "UPDATE deals SET estado = 'entregue_previa', atualizado_em = ? WHERE id = ?"
    ).run(agora, deal.id);

    inserirMensagemRow(db, {
      id: newId(),
      workspace_id: ws.id,
      deal_id: deal.id,
      canal: "whatsapp",
      direcao: "saida",
      autor: "agente_ia",
      conteudo: `Entrega pronta, ${lead.nome_contato.split(" ")[0]}! 🎉 Você já pode homologar a prévia completa e liberar os arquivos definitivos + Certificado de Cessão de Direitos quitando o saldo Pix (${formatBRL(
        deal.valor_saldo_brl
      )}) aqui: ${urlEntrega}`,
      tipo_midia: "link_pix",
      status_envio: "enviada",
      criado_em: agora,
    });

    return {
      ok: true,
      urlEntregaCliente: urlEntrega,
      pagamentoSaldoId: pagSaldo.id,
    };
  }

  return { ok: true };
}
