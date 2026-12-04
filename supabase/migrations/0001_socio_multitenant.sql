-- ============================================================================
-- SÓCIO COMERCIAL DE IA ("Socio") — Schema Multi-Tenant Postgres / Supabase
-- Arquitetura Fase 1 (Máquina Privada) -> Fase 2/3 (SaaS Multi-Tenant)
-- Moeda padrão: BRL (R$) | Conformidade LGPD + Travas Financeiras no Banco
-- ============================================================================

create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- 1. MULTI-TENANCY & IDENTIDADE
create table if not exists workspaces (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  slug text unique not null,
  nome_marca text not null,
  nome_fundador text not null,
  cidade_base text default 'Curitiba, PR',
  regime_tributario text not null default 'MEI' check (regime_tributario in ('MEI', 'SIMPLES', 'LUCRO_PRESUMIDO', 'PF')),
  teto_anual_brl numeric(12,2) not null default 81000.00,
  meta_mensal_brl numeric(12,2) not null default 12000.00,
  custo_hora_minimo_brl numeric(10,2) not null default 120.00,
  piso_projeto_brl numeric(10,2) not null default 1500.00,
  percentual_sinal_padrao numeric(5,2) not null default 50.00,
  desconto_avista_max_pct numeric(5,2) not null default 10.00,
  horas_livres_semana numeric(5,2) not null default 24.00,
  nichos_vetados text[] not null default array['apostas e jogos de azar', 'promessa clínica médica', 'pirâmide financeira', 'adulto'],
  socio_ativo boolean not null default false,
  modo_ferias boolean not null default false,
  plano text not null default 'privado' check (plano in ('privado', 'solo', 'pro', 'enterprise')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists membros (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null,
  papel text not null default 'dono' check (papel in ('dono', 'admin', 'construtor', 'leitura')),
  criado_em timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

-- 2. INVENTÁRIO DE HABILIDADES & CAPACIDADE
create table if not exists habilidades (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  nome text not null,
  categoria text not null check (categoria in ('site_landing', 'web_mobile_app', 'video_motion', 'slides_apresentacao', 'treinamento_curso', 'ferramenta_automacao')),
  nivel int not null default 4 check (nivel between 1 and 5),
  horas_tipicas numeric(6,2) not null default 14.0,
  preferencia int not null default 5 check (preferencia between 1 and 5),
  descricao_entregavel text not null,
  exemplos_portfolio jsonb not null default '[]'::jsonb,
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);

create table if not exists capacidade_semanal (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  semana_inicio date not null,
  horas_totais numeric(5,2) not null,
  horas_comprometidas numeric(5,2) not null default 0,
  freio_prospeccao boolean not null default false,
  primary key (workspace_id, semana_inicio)
);

-- 3. ESTRATEGISTA DE NICHO & MICRO-OFERTAS (BANDIT)
create table if not exists ofertas (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  habilidade_id uuid references habilidades(id) on delete set null,
  titulo text not null,
  nicho text not null,
  perfil_comprador text not null,
  dor_urgente text not null,
  promessa_tangivel text not null,
  tipo_prototipo text not null check (tipo_prototipo in ('landing', 'app', 'slides', 'video', 'ferramenta')),
  escopo_base jsonb not null default '{}'::jsonb,
  ticket_min_brl numeric(10,2) not null,
  ticket_alvo_brl numeric(10,2) not null,
  ticket_ideal_brl numeric(10,2) not null,
  horas_estimadas numeric(6,2) not null,
  score_aposta numeric(5,2) not null default 0,
  alocacao_bandit_pct numeric(5,2) not null default 30,
  orcamento_abordagens int not null default 40,
  abordagens_realizadas int not null default 0,
  respostas_recebidas int not null default 0,
  deals_fechados int not null default 0,
  status text not null default 'ativa' check (status in ('teste', 'ativa', 'pausada', 'arquivada')),
  criado_em timestamptz not null default now()
);

-- 4. LEADS, CONSENTIMENTO LGPD & LISTA DE SUPRESSÃO
create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  oferta_id uuid references ofertas(id) on delete set null,
  nome_contato text not null,
  cargo text not null default 'Sócio(a)-Proprietário(a)',
  empresa text not null,
  cnpj text,
  cidade_uf text not null,
  nicho text not null,
  fonte text not null check (fonte in ('google_maps', 'cnpj_recente', 'plataforma_freela', 'inbound_instagram', 'inbound_whatsapp', 'email_b2b', 'indicacao')),
  canal_primario text not null check (canal_primario in ('whatsapp', 'instagram', 'linkedin', 'tiktok', 'email')),
  handle_social text,
  email_corporativo text,
  telefone_whatsapp text,
  website_atual text,
  evidencias_dor jsonb not null default '[]'::jsonb,
  dossie_resumo text not null,
  impacto_mensal_estimado_brl numeric(10,2) not null default 0,
  orcamento_estimado_brl numeric(10,2) not null default 0,
  score_dor int not null default 0 check (score_dor between 0 and 100),
  score_capacidade_pagamento int not null default 0 check (score_capacidade_pagamento between 0 and 100),
  score_qualificacao int not null default 0 check (score_qualificacao between 0 and 100),
  base_legal_lgpd text not null check (base_legal_lgpd in ('consentimento_inbound', 'legitimo_interesse_b2b', 'execucao_preliminar_contrato')),
  opt_in_confirmado boolean not null default false,
  status_ruido text not null default 'oculto' check (status_ruido in ('oculto', 'relevante', 'descartado_silencioso', 'suprimido')),
  motivo_descarte text,
  expira_anonimizacao_em date not null default (current_date + interval '90 days'),
  criado_em timestamptz not null default now()
);

create table if not exists supressao_global (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  canal text not null,
  identificador_hash text not null,
  motivo text not null,
  criado_em timestamptz not null default now(),
  primary key (workspace_id, canal, identificador_hash)
);

-- 5. CANAIS SOCIAIS & MATRIZ DE AUTONOMIA
create table if not exists canais (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  tipo text not null check (tipo in ('whatsapp', 'instagram', 'linkedin', 'tiktok', 'email')),
  nome_exibicao text not null,
  conta_conectada text not null,
  conectado boolean not null default true,
  modo_padrao text not null check (modo_padrao in ('rascunho', 'aprovacao_1clique', 'piloto_automatico')),
  automacao_oficial_disponivel boolean not null default false,
  limite_diario int not null default 25,
  enviados_hoje int not null default 0,
  taxa_bloqueio_pct numeric(5,2) not null default 0.0,
  saude text not null default 'saudavel' check (saude in ('saudavel', 'atencao', 'pausado_seguranca')),
  escopos_concedidos text[] not null default array[]::text[],
  notas_antiban text not null,
  unique (workspace_id, tipo)
);

create table if not exists politicas_autonomia (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  canal text not null,
  etapa text not null check (etapa in ('prospeccao', 'qualificacao', 'prototipagem', 'proposta_preco', 'cobranca_fechamento')),
  modo text not null check (modo in ('rascunho', 'aprovacao_1clique', 'piloto_automatico')),
  aprovacoes_consecutivas int not null default 0,
  unique (workspace_id, canal, etapa)
);

-- 6. DEALS (MÁQUINA DE ESTADOS) & CONVERSAS
create table if not exists deals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  lead_id uuid not null references leads(id) on delete cascade,
  oferta_id uuid references ofertas(id) on delete set null,
  titulo text not null,
  estado text not null default 'descoberto' check (estado in (
    'descoberto', 'abordado', 'em_conversa', 'qualificado', 'prototipado',
    'checkin_cirurgico', 'proposta_enviada', 'escopo_assinado',
    'financiado', 'em_producao', 'entregue_previa', 'pago_final', 'encerrado', 'arquivado'
  )),
  pacote_escolhido text not null default 'melhor' check (pacote_escolhido in ('bom', 'melhor', 'ideal')),
  valor_total_brl numeric(10,2) not null default 0,
  percentual_sinal numeric(5,2) not null default 50.00,
  valor_sinal_brl numeric(10,2) not null default 0,
  valor_saldo_brl numeric(10,2) not null default 0,
  desconto_aplicado_pct numeric(5,2) not null default 0,
  horas_estimadas numeric(6,2) not null default 14,
  horas_reais numeric(6,2),
  prazo_dias_uteis int not null default 6,
  data_limite_entrega date,
  urgencia text not null default 'media' check (urgencia in ('baixa', 'media', 'alta', 'imediata')),
  humano_assumiu boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists mensagens (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  deal_id uuid not null references deals(id) on delete cascade,
  canal text not null,
  direcao text not null check (direcao in ('saida', 'entrada', 'nota_humana')),
  autor text not null check (autor in ('agente_ia', 'cliente', 'fundador')),
  conteudo text not null,
  tipo_midia text not null default 'texto' check (tipo_midia in ('texto', 'audio_curto', 'link_prototipo', 'link_proposta', 'link_pix')),
  status_envio text not null default 'enviada' check (status_envio in ('rascunho_humano', 'aguardando_1clique', 'enviada', 'bloqueada_sentinela')),
  verificada_sentinela boolean not null default true,
  criado_em timestamptz not null default now()
);

-- 7. PROTÓTIPOS RÁPIDOS (ARMA DE VENDA + HEAD START)
create table if not exists prototipos (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  deal_id uuid not null references deals(id) on delete cascade,
  tipo text not null check (tipo in ('landing', 'app', 'slides', 'video', 'ferramenta')),
  titulo text not null,
  slug_publico text unique not null,
  conteudo_estruturado jsonb not null,
  html_preview text not null,
  marca_dagua boolean not null default true,
  avaliacao_qualidade jsonb not null default '{}'::jsonb,
  aprovado_avaliador boolean not null default true,
  visualizacoes int not null default 0,
  custo_geracao_brl numeric(8,2) not null default 1.85,
  expira_em timestamptz not null default (now() + interval '7 days'),
  criado_em timestamptz not null default now()
);

-- 8. PROPOSTAS, ESCOPO BLINDADO & ASSINATURAS
create table if not exists propostas (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  deal_id uuid unique not null references deals(id) on delete cascade,
  valor_anual_cliente_brl numeric(12,2) not null,
  racional_precificacao text not null,
  opcoes_pacotes jsonb not null,
  validade_dias int not null default 5,
  criado_em timestamptz not null default now()
);

create table if not exists escopos (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  deal_id uuid not null references deals(id) on delete cascade,
  versao int not null default 1,
  resumo_objetivo text not null,
  entregaveis jsonb not null,
  requisitos_funcionais jsonb not null,
  formato_entrega text not null,
  fora_do_escopo jsonb not null,
  cliente_fornece jsonb not null,
  criterios_aceite jsonb not null,
  max_revisoes int not null default 2,
  janela_revisao_dias int not null default 7,
  aceite_tacito_dias int not null default 5,
  clausula_pi text not null,
  validado_advogado_diabo boolean not null default true,
  alertas_validador jsonb not null default '[]'::jsonb,
  hash_sha256 text not null,
  criado_em timestamptz not null default now()
);

create table if not exists assinaturas (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  deal_id uuid not null references deals(id) on delete cascade,
  escopo_id uuid not null references escopos(id) on delete cascade,
  provedor text not null default 'zapsign_nativo',
  status text not null default 'pendente' check (status in ('pendente', 'assinado', 'recusado')),
  nome_assinante text,
  documento_cpf_cnpj text,
  email_assinante text,
  ip_assinante text,
  hash_assinado text,
  assinado_em timestamptz,
  criado_em timestamptz not null default now()
);

-- 9. GUARDIÃO FINANCEIRO (PIX, SPLIT & WEBHOOKS IDEMPOTENTES)
create table if not exists pagamentos (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  deal_id uuid not null references deals(id) on delete cascade,
  tipo text not null check (tipo in ('sinal', 'saldo', 'aditivo')),
  descricao text not null,
  valor_brl numeric(10,2) not null,
  provedor text not null default 'asaas_pix',
  cobranca_externa_id text unique not null,
  pix_copia_cola text not null,
  status text not null default 'aguardando' check (status in ('aguardando', 'confirmado', 'vencido', 'estornado')),
  vencimento_em timestamptz not null,
  confirmado_em timestamptz,
  criado_em timestamptz not null default now()
);

create table if not exists eventos_pagamento (
  provedor text not null,
  event_id text not null,
  pagamento_id uuid references pagamentos(id) on delete set null,
  payload jsonb not null,
  recebido_em timestamptz not null default now(),
  primary key (provedor, event_id)
);

-- 10. EXECUÇÃO, CARDS DE PROJETO FECHADO, COFRE DE ENTREGAS & ADITIVOS
create table if not exists cards_projeto (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  deal_id uuid unique not null references deals(id) on delete cascade,
  perfil_cliente_resumo text not null,
  dor_diagnosticada text not null,
  checklist_entregaveis jsonb not null,
  roadmap_construcao jsonb not null,
  notas_arquitetura text not null,
  materiais_cliente_status jsonb not null,
  url_entrega_previa text,
  pacote_final_conteudo jsonb,
  entregue_em timestamptz,
  encerrado_em timestamptz,
  criado_em timestamptz not null default now()
);

create table if not exists aditivos_escopo (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  deal_id uuid not null references deals(id) on delete cascade,
  pedido_cliente text not null,
  justificativa_fora_escopo text not null,
  valor_aditivo_brl numeric(10,2) not null,
  prazo_extra_dias int not null default 1,
  pagamento_id uuid references pagamentos(id) on delete set null,
  status text not null default 'proposto' check (status in ('proposto', 'pago_aprovado', 'recusado')),
  criado_em timestamptz not null default now()
);

-- 11. NOTIFICAÇÕES CIRÚRGICAS (ESCUDO ANTI-RUÍDO) & MEMÓRIA SEMÂNTICA
create table if not exists notificacoes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  deal_id uuid references deals(id) on delete cascade,
  tipo text not null check (tipo in ('checkin_cirurgico', 'card_financiado', 'alerta_risco', 'saldo_recebido')),
  categoria_checkin text,
  titulo text not null,
  resumo_curto text not null,
  recomendacao_socio text not null,
  racional_por_que text not null,
  resolvida boolean not null default false,
  acao_tomada text,
  criado_em timestamptz not null default now()
);

create table if not exists memoria_semantica (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  nicho text not null,
  aprendizado text not null,
  embedding vector(1536),
  criado_em timestamptz not null default now()
);

create table if not exists execucoes_agente (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  deal_id uuid references deals(id) on delete set null,
  agente text not null,
  acao text not null,
  resumo text not null,
  custo_brl numeric(8,4) not null default 0.02,
  visivel_apenas_bastidores boolean not null default true,
  criado_em timestamptz not null default now()
);

-- ============================================================================
-- TRAVA DURA DE FINANCIAMENTO (HARD FINANCIAL GATEKEEPER TRIGGER)
-- Impede fisicamente que qualquer deal entre em 'financiado' ou 'em_producao'
-- sem Termo Assinado + Sinal Pix Confirmado, ou 'pago_final' sem Saldo Pix.
-- ============================================================================
create or replace function impor_trava_financeira_deal() returns trigger as $$
begin
  if new.estado in ('financiado', 'em_producao') then
    if not exists (
      select 1 from assinaturas a
      where a.deal_id = new.id and a.status = 'assinado'
    ) then
      raise exception 'TRAVA_FINANCEIRA_TERMO: Deal % bloqueado — Termo de Escopo ainda não foi assinado.', new.id;
    end if;

    if not exists (
      select 1 from pagamentos p
      where p.deal_id = new.id and p.tipo = 'sinal' and p.status = 'confirmado'
    ) then
      raise exception 'TRAVA_FINANCEIRA_SINAL: Deal % bloqueado — Sinal Pix obrigatório ainda não compensou.', new.id;
    end if;
  end if;

  if new.estado in ('pago_final', 'encerrado') then
    if not exists (
      select 1 from pagamentos p
      where p.deal_id = new.id and p.tipo = 'saldo' and p.status = 'confirmado'
    ) then
      raise exception 'TRAVA_FINANCEIRA_SALDO: Deal % bloqueado — Saldo final Pix ainda não foi confirmado.', new.id;
    end if;
  end if;

  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_deals_trava_financeira on deals;
create trigger trg_deals_trava_financeira
  before insert or update of estado on deals
  for each row execute function impor_trava_financeira_deal();

-- ============================================================================
-- ROW LEVEL SECURITY (MULTI-TENANCY NATIVO PARA FASE SAAS)
-- ============================================================================
alter table workspaces enable row level security;
alter table habilidades enable row level security;
alter table ofertas enable row level security;
alter table leads enable row level security;
alter table canais enable row level security;
alter table politicas_autonomia enable row level security;
alter table deals enable row level security;
alter table mensagens enable row level security;
alter table prototipos enable row level security;
alter table propostas enable row level security;
alter table escopos enable row level security;
alter table assinaturas enable row level security;
alter table pagamentos enable row level security;
alter table cards_projeto enable row level security;
alter table notificacoes enable row level security;
alter table execucoes_agente enable row level security;
