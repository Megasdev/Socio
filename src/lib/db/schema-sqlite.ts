export const SQLITE_SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  nome_marca TEXT NOT NULL,
  nome_fundador TEXT NOT NULL,
  cidade_base TEXT NOT NULL DEFAULT 'Curitiba, PR',
  chave_pix_recebedor TEXT NOT NULL DEFAULT 'financeiro@sociocomercial.com.br',
  regime_tributario TEXT NOT NULL DEFAULT 'MEI',
  teto_anual_brl REAL NOT NULL DEFAULT 81000,
  meta_mensal_brl REAL NOT NULL DEFAULT 12000,
  custo_hora_minimo_brl REAL NOT NULL DEFAULT 120,
  piso_projeto_brl REAL NOT NULL DEFAULT 1500,
  percentual_sinal_padrao REAL NOT NULL DEFAULT 50,
  desconto_avista_max_pct REAL NOT NULL DEFAULT 10,
  horas_livres_semana REAL NOT NULL DEFAULT 24,
  limite_diario_abordagens INTEGER NOT NULL DEFAULT 25,
  janela_horario_inicio INTEGER NOT NULL DEFAULT 8,
  janela_horario_fim INTEGER NOT NULL DEFAULT 20,
  nichos_vetados TEXT NOT NULL DEFAULT '[]',
  socio_ativo INTEGER NOT NULL DEFAULT 1,
  modo_ferias INTEGER NOT NULL DEFAULT 0,
  plano TEXT NOT NULL DEFAULT 'privado',
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS habilidades (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  categoria TEXT NOT NULL,
  nivel INTEGER NOT NULL DEFAULT 5,
  horas_tipicas REAL NOT NULL DEFAULT 14,
  preferencia INTEGER NOT NULL DEFAULT 5,
  descricao_entregavel TEXT NOT NULL,
  ativa INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS ofertas (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  habilidade_id TEXT REFERENCES habilidades(id) ON DELETE SET NULL,
  titulo TEXT NOT NULL,
  nicho TEXT NOT NULL,
  perfil_comprador TEXT NOT NULL,
  dor_urgente TEXT NOT NULL,
  promessa_tangivel TEXT NOT NULL,
  tipo_prototipo TEXT NOT NULL,
  ticket_min_brl REAL NOT NULL,
  ticket_alvo_brl REAL NOT NULL,
  ticket_ideal_brl REAL NOT NULL,
  horas_estimadas REAL NOT NULL,
  score_aposta REAL NOT NULL DEFAULT 0,
  alocacao_bandit_pct REAL NOT NULL DEFAULT 30,
  orcamento_abordagens INTEGER NOT NULL DEFAULT 40,
  abordagens_realizadas INTEGER NOT NULL DEFAULT 0,
  respostas_recebidas INTEGER NOT NULL DEFAULT 0,
  deals_fechados INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ativa'
);

CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  oferta_id TEXT REFERENCES ofertas(id) ON DELETE SET NULL,
  nome_contato TEXT NOT NULL,
  cargo TEXT NOT NULL,
  empresa TEXT NOT NULL,
  cnpj TEXT,
  cidade_uf TEXT NOT NULL,
  nicho TEXT NOT NULL,
  fonte TEXT NOT NULL,
  canal_primario TEXT NOT NULL,
  handle_social TEXT,
  email_corporativo TEXT,
  telefone_whatsapp TEXT,
  website_atual TEXT,
  evidencias_dor TEXT NOT NULL DEFAULT '[]',
  dossie_resumo TEXT NOT NULL,
  impacto_mensal_estimado_brl REAL NOT NULL DEFAULT 0,
  orcamento_estimado_brl REAL NOT NULL DEFAULT 0,
  score_dor INTEGER NOT NULL DEFAULT 0,
  score_capacidade_pagamento INTEGER NOT NULL DEFAULT 0,
  score_qualificacao INTEGER NOT NULL DEFAULT 0,
  base_legal_lgpd TEXT NOT NULL,
  opt_in_confirmado INTEGER NOT NULL DEFAULT 0,
  status_ruido TEXT NOT NULL DEFAULT 'oculto',
  motivo_descarte TEXT,
  expira_anonimizacao_em TEXT NOT NULL,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS supressao_global (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  canal TEXT NOT NULL,
  identificador_hash TEXT NOT NULL,
  motivo TEXT NOT NULL,
  criado_em TEXT NOT NULL,
  PRIMARY KEY (workspace_id, canal, identificador_hash)
);

CREATE TABLE IF NOT EXISTS canais (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  nome_exibicao TEXT NOT NULL,
  conta_conectada TEXT NOT NULL,
  conectado INTEGER NOT NULL DEFAULT 1,
  modo_padrao TEXT NOT NULL,
  automacao_oficial_disponivel INTEGER NOT NULL DEFAULT 0,
  limite_diario INTEGER NOT NULL DEFAULT 25,
  enviados_hoje INTEGER NOT NULL DEFAULT 0,
  taxa_bloqueio_pct REAL NOT NULL DEFAULT 0,
  saude TEXT NOT NULL DEFAULT 'saudavel',
  escopos_concedidos TEXT NOT NULL DEFAULT '[]',
  notas_antiban TEXT NOT NULL,
  UNIQUE(workspace_id, tipo)
);

CREATE TABLE IF NOT EXISTS politicas_autonomia (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  canal TEXT NOT NULL,
  etapa TEXT NOT NULL,
  modo TEXT NOT NULL,
  aprovacoes_consecutivas INTEGER NOT NULL DEFAULT 0,
  UNIQUE(workspace_id, canal, etapa)
);

CREATE TABLE IF NOT EXISTS deals (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  oferta_id TEXT REFERENCES ofertas(id) ON DELETE SET NULL,
  titulo TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'descoberto',
  pacote_escolhido TEXT NOT NULL DEFAULT 'melhor',
  valor_total_brl REAL NOT NULL DEFAULT 0,
  percentual_sinal REAL NOT NULL DEFAULT 50,
  valor_sinal_brl REAL NOT NULL DEFAULT 0,
  valor_saldo_brl REAL NOT NULL DEFAULT 0,
  desconto_aplicado_pct REAL NOT NULL DEFAULT 0,
  horas_estimadas REAL NOT NULL DEFAULT 14,
  horas_reais REAL,
  prazo_dias_uteis INTEGER NOT NULL DEFAULT 6,
  data_limite_entrega TEXT,
  urgencia TEXT NOT NULL DEFAULT 'media',
  humano_assumiu INTEGER NOT NULL DEFAULT 0,
  criado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mensagens (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  canal TEXT NOT NULL,
  direcao TEXT NOT NULL,
  autor TEXT NOT NULL,
  conteudo TEXT NOT NULL,
  tipo_midia TEXT NOT NULL DEFAULT 'texto',
  status_envio TEXT NOT NULL DEFAULT 'enviada',
  url_acao_externa TEXT,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS prototipos (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  titulo TEXT NOT NULL,
  slug_publico TEXT UNIQUE NOT NULL,
  conteudo_estruturado TEXT NOT NULL,
  html_preview TEXT NOT NULL,
  marca_dagua INTEGER NOT NULL DEFAULT 1,
  avaliacao_qualidade TEXT NOT NULL,
  aprovado_avaliador INTEGER NOT NULL DEFAULT 1,
  visualizacoes INTEGER NOT NULL DEFAULT 0,
  custo_geracao_brl REAL NOT NULL DEFAULT 1.85,
  expira_em TEXT NOT NULL,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS propostas (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  deal_id TEXT UNIQUE NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  valor_anual_cliente_brl REAL NOT NULL,
  racional_precificacao TEXT NOT NULL,
  opcoes_pacotes TEXT NOT NULL,
  validade_dias INTEGER NOT NULL DEFAULT 5,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS escopos (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  versao INTEGER NOT NULL DEFAULT 1,
  resumo_objetivo TEXT NOT NULL,
  entregaveis TEXT NOT NULL,
  requisitos_funcionais TEXT NOT NULL,
  formato_entrega TEXT NOT NULL,
  fora_do_escopo TEXT NOT NULL,
  cliente_fornece TEXT NOT NULL,
  criterios_aceite TEXT NOT NULL,
  max_revisoes INTEGER NOT NULL DEFAULT 2,
  janela_revisao_dias INTEGER NOT NULL DEFAULT 7,
  aceite_tacito_dias INTEGER NOT NULL DEFAULT 5,
  clausula_pi TEXT NOT NULL,
  validado_advogado_diabo INTEGER NOT NULL DEFAULT 1,
  alertas_validador TEXT NOT NULL DEFAULT '[]',
  hash_sha256 TEXT NOT NULL,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assinaturas (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  escopo_id TEXT NOT NULL REFERENCES escopos(id) ON DELETE CASCADE,
  provedor TEXT NOT NULL DEFAULT 'zapsign_nativo',
  status TEXT NOT NULL DEFAULT 'pendente',
  nome_assinante TEXT,
  documento_cpf_cnpj TEXT,
  email_assinante TEXT,
  ip_assinante TEXT,
  hash_assinado TEXT,
  assinado_em TEXT,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pagamentos (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  descricao TEXT NOT NULL,
  valor_brl REAL NOT NULL,
  provedor TEXT NOT NULL DEFAULT 'asaas_pix',
  cobranca_externa_id TEXT UNIQUE NOT NULL,
  pix_copia_cola TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'aguardando',
  vencimento_em TEXT NOT NULL,
  confirmado_em TEXT,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS eventos_pagamento (
  provedor TEXT NOT NULL,
  event_id TEXT NOT NULL,
  pagamento_id TEXT REFERENCES pagamentos(id) ON DELETE SET NULL,
  payload TEXT NOT NULL,
  recebido_em TEXT NOT NULL,
  PRIMARY KEY (provedor, event_id)
);

CREATE TABLE IF NOT EXISTS cards_projeto (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  deal_id TEXT UNIQUE NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  perfil_cliente_resumo TEXT NOT NULL,
  dor_diagnosticada TEXT NOT NULL,
  checklist_entregaveis TEXT NOT NULL,
  roadmap_construcao TEXT NOT NULL,
  notas_arquitetura TEXT NOT NULL,
  materiais_cliente_status TEXT NOT NULL,
  url_entrega_previa TEXT,
  pacote_final_conteudo TEXT,
  entregue_em TEXT,
  encerrado_em TEXT,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS aditivos_escopo (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  pedido_cliente TEXT NOT NULL,
  justificativa_fora_escopo TEXT NOT NULL,
  valor_aditivo_brl REAL NOT NULL,
  prazo_extra_dias INTEGER NOT NULL DEFAULT 1,
  pagamento_id TEXT REFERENCES pagamentos(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'proposto',
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notificacoes (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  deal_id TEXT REFERENCES deals(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('checkin_cirurgico', 'card_financiado', 'alerta_risco', 'saldo_recebido')),
  categoria_checkin TEXT,
  titulo TEXT NOT NULL,
  resumo_curto TEXT NOT NULL,
  recomendacao_socio TEXT NOT NULL,
  racional_por_que TEXT NOT NULL,
  resolvida INTEGER NOT NULL DEFAULT 0,
  acao_tomada TEXT,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS execucoes_agente (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  deal_id TEXT REFERENCES deals(id) ON DELETE SET NULL,
  agente TEXT NOT NULL,
  acao TEXT NOT NULL,
  resumo TEXT NOT NULL,
  custo_brl REAL NOT NULL DEFAULT 0.02,
  visivel_apenas_bastidores INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL
);

-- ============================================================================
-- TRAVAS DURAS NO BANCO DE DADOS (HARD FINANCIAL LOCK TRIGGERS)
-- Nenhum agente nem rota de API consegue colocar um deal em 'financiado' ou
-- 'em_producao' sem Termo Assinado + Sinal Pix Confirmado, ou 'pago_final'
-- / 'encerrado' sem Saldo Pix Confirmado.
-- ============================================================================
CREATE TRIGGER IF NOT EXISTS trg_deals_trava_financeira_insert
BEFORE INSERT ON deals
WHEN NEW.estado IN ('financiado', 'em_producao', 'pago_final', 'encerrado')
BEGIN
  SELECT CASE
    WHEN NEW.estado IN ('financiado', 'em_producao') AND NOT EXISTS (
      SELECT 1 FROM assinaturas a WHERE a.deal_id = NEW.id AND a.status = 'assinado'
    ) THEN RAISE(ABORT, 'TRAVA_FINANCEIRA_TERMO: Termo de Escopo ainda não assinado.')
    WHEN NEW.estado IN ('financiado', 'em_producao') AND NOT EXISTS (
      SELECT 1 FROM pagamentos p WHERE p.deal_id = NEW.id AND p.tipo = 'sinal' AND p.status = 'confirmado'
    ) THEN RAISE(ABORT, 'TRAVA_FINANCEIRA_SINAL: Sinal Pix obrigatório ainda não confirmado.')
    WHEN NEW.estado IN ('pago_final', 'encerrado') AND NOT EXISTS (
      SELECT 1 FROM pagamentos p WHERE p.deal_id = NEW.id AND p.tipo = 'saldo' AND p.status = 'confirmado'
    ) THEN RAISE(ABORT, 'TRAVA_FINANCEIRA_SALDO: Saldo final Pix ainda não confirmado.')
  END;
END;

CREATE TRIGGER IF NOT EXISTS trg_deals_trava_financeira_update
BEFORE UPDATE OF estado ON deals
WHEN NEW.estado IN ('financiado', 'em_producao', 'pago_final', 'encerrado')
BEGIN
  SELECT CASE
    WHEN NEW.estado IN ('financiado', 'em_producao') AND NOT EXISTS (
      SELECT 1 FROM assinaturas a WHERE a.deal_id = NEW.id AND a.status = 'assinado'
    ) THEN RAISE(ABORT, 'TRAVA_FINANCEIRA_TERMO: Termo de Escopo ainda não assinado.')
    WHEN NEW.estado IN ('financiado', 'em_producao') AND NOT EXISTS (
      SELECT 1 FROM pagamentos p WHERE p.deal_id = NEW.id AND p.tipo = 'sinal' AND p.status = 'confirmado'
    ) THEN RAISE(ABORT, 'TRAVA_FINANCEIRA_SINAL: Sinal Pix obrigatório ainda não confirmado.')
    WHEN NEW.estado IN ('pago_final', 'encerrado') AND NOT EXISTS (
      SELECT 1 FROM pagamentos p WHERE p.deal_id = NEW.id AND p.tipo = 'saldo' AND p.status = 'confirmado'
    ) THEN RAISE(ABORT, 'TRAVA_FINANCEIRA_SALDO: Saldo final Pix ainda não confirmado.')
  END;
END;
`;
