import { z } from "zod";

export type CategoriaHabilidade =
  | "site_landing"
  | "web_mobile_app"
  | "video_motion"
  | "slides_apresentacao"
  | "treinamento_curso"
  | "ferramenta_automacao";

export type TipoCanal = "whatsapp" | "instagram" | "linkedin" | "tiktok" | "email";

export type ModoAutonomia = "rascunho" | "aprovacao_1clique" | "piloto_automatico";

export type EtapaFluxo =
  | "prospeccao"
  | "qualificacao"
  | "prototipagem"
  | "proposta_preco"
  | "cobranca_fechamento";

export type EstadoDeal =
  | "descoberto"
  | "abordado"
  | "em_conversa"
  | "qualificado"
  | "prototipado"
  | "checkin_cirurgico"
  | "proposta_enviada"
  | "escopo_assinado"
  | "financiado"
  | "em_producao"
  | "entregue_previa"
  | "pago_final"
  | "encerrado"
  | "arquivado";

export type TipoPrototipo = "landing" | "app" | "slides" | "video" | "ferramenta";

export type TipoNotificacao =
  | "checkin_cirurgico"
  | "card_financiado"
  | "alerta_risco"
  | "saldo_recebido";

export interface Workspace {
  id: string;
  nome: string;
  slug: string;
  nome_marca: string;
  nome_fundador: string;
  cidade_base: string;
  chave_pix_recebedor: string;
  regime_tributario: "MEI" | "SIMPLES" | "LUCRO_PRESUMIDO" | "PF";
  teto_anual_brl: number;
  meta_mensal_brl: number;
  custo_hora_minimo_brl: number;
  piso_projeto_brl: number;
  percentual_sinal_padrao: number;
  desconto_avista_max_pct: number;
  horas_livres_semana: number;
  limite_diario_abordagens: number;
  janela_horario_inicio: number;
  janela_horario_fim: number;
  nichos_vetados: string[];
  socio_ativo: boolean;
  modo_ferias: boolean;
  plano: "privado" | "solo" | "pro" | "enterprise";
  criado_em: string;
}

export interface Habilidade {
  id: string;
  workspace_id: string;
  nome: string;
  categoria: CategoriaHabilidade;
  nivel: number;
  horas_tipicas: number;
  preferencia: number;
  descricao_entregavel: string;
  ativa: boolean;
}

export interface Oferta {
  id: string;
  workspace_id: string;
  habilidade_id: string | null;
  titulo: string;
  nicho: string;
  perfil_comprador: string;
  dor_urgente: string;
  promessa_tangivel: string;
  tipo_prototipo: TipoPrototipo;
  ticket_min_brl: number;
  ticket_alvo_brl: number;
  ticket_ideal_brl: number;
  horas_estimadas: number;
  score_aposta: number;
  alocacao_bandit_pct: number;
  orcamento_abordagens: number;
  abordagens_realizadas: number;
  respostas_recebidas: number;
  deals_fechados: number;
  status: "teste" | "ativa" | "pausada" | "arquivada";
}

export interface Lead {
  id: string;
  workspace_id: string;
  oferta_id: string | null;
  nome_contato: string;
  cargo: string;
  empresa: string;
  cnpj: string | null;
  cidade_uf: string;
  nicho: string;
  fonte:
    | "google_maps"
    | "cnpj_recente"
    | "plataforma_freela"
    | "inbound_instagram"
    | "inbound_whatsapp"
    | "email_b2b"
    | "indicacao";
  canal_primario: TipoCanal;
  handle_social: string | null;
  email_corporativo: string | null;
  telefone_whatsapp: string | null;
  website_atual: string | null;
  evidencias_dor: string[];
  dossie_resumo: string;
  impacto_mensal_estimado_brl: number;
  orcamento_estimado_brl: number;
  score_dor: number;
  score_capacidade_pagamento: number;
  score_qualificacao: number;
  base_legal_lgpd:
    | "consentimento_inbound"
    | "legitimo_interesse_b2b"
    | "execucao_preliminar_contrato";
  opt_in_confirmado: boolean;
  status_ruido: "oculto" | "relevante" | "descartado_silencioso" | "suprimido";
  motivo_descarte: string | null;
  expira_anonimizacao_em: string;
  criado_em: string;
}

export interface Canal {
  id: string;
  workspace_id: string;
  tipo: TipoCanal;
  nome_exibicao: string;
  conta_conectada: string;
  conectado: boolean;
  modo_padrao: ModoAutonomia;
  automacao_oficial_disponivel: boolean;
  limite_diario: number;
  enviados_hoje: number;
  taxa_bloqueio_pct: number;
  saude: "saudavel" | "atencao" | "pausado_seguranca";
  escopos_concedidos: string[];
  notas_antiban: string;
}

export interface PoliticaAutonomia {
  id: string;
  workspace_id: string;
  canal: TipoCanal;
  etapa: EtapaFluxo;
  modo: ModoAutonomia;
  aprovacoes_consecutivas: number;
}

export interface Deal {
  id: string;
  workspace_id: string;
  lead_id: string;
  oferta_id: string | null;
  titulo: string;
  estado: EstadoDeal;
  pacote_escolhido: "bom" | "melhor" | "ideal";
  valor_total_brl: number;
  percentual_sinal: number;
  valor_sinal_brl: number;
  valor_saldo_brl: number;
  desconto_aplicado_pct: number;
  horas_estimadas: number;
  horas_reais: number | null;
  prazo_dias_uteis: number;
  data_limite_entrega: string | null;
  urgencia: "baixa" | "media" | "alta" | "imediata";
  humano_assumiu: boolean;
  criado_em: string;
  atualizado_em: string;
}

export interface Mensagem {
  id: string;
  workspace_id: string;
  deal_id: string;
  canal: TipoCanal;
  direcao: "saida" | "entrada" | "nota_humana";
  autor: "agente_ia" | "cliente" | "fundador";
  conteudo: string;
  tipo_midia: "texto" | "audio_curto" | "link_prototipo" | "link_proposta" | "link_pix";
  status_envio: "rascunho_humano" | "aguardando_1clique" | "enviada" | "bloqueada_sentinela";
  url_acao_externa?: string | null;
  criado_em: string;
}

export interface AvaliacaoPrototipo {
  aprovado: boolean;
  nota: number;
  marca_personalizada: boolean;
  sem_lorem_ipsum: boolean;
  responsivo_mobile: boolean;
  cta_funcional: boolean;
  observacoes: string[];
}

export interface Prototipo {
  id: string;
  workspace_id: string;
  deal_id: string;
  tipo: TipoPrototipo;
  titulo: string;
  slug_publico: string;
  conteudo_estruturado: Record<string, unknown>;
  html_preview: string;
  marca_dagua: boolean;
  avaliacao_qualidade: AvaliacaoPrototipo;
  aprovado_avaliador: boolean;
  visualizacoes: number;
  custo_geracao_brl: number;
  expira_em: string;
  criado_em: string;
}

export interface OpcaoPacoteProposta {
  id: "bom" | "melhor" | "ideal";
  nome: string;
  subtitulo: string;
  valor_brl: number;
  valor_avista_pix_brl: number;
  prazo_dias_uteis: number;
  destaque_recomendado: boolean;
  entregaveis_resumo: string[];
}

export interface Proposta {
  id: string;
  workspace_id: string;
  deal_id: string;
  valor_anual_cliente_brl: number;
  racional_precificacao: string;
  opcoes_pacotes: OpcaoPacoteProposta[];
  validade_dias: number;
  criado_em: string;
}

export interface Escopo {
  id: string;
  workspace_id: string;
  deal_id: string;
  versao: number;
  resumo_objetivo: string;
  entregaveis: string[];
  requisitos_funcionais: string[];
  formato_entrega: string;
  fora_do_escopo: string[];
  cliente_fornece: string[];
  criterios_aceite: string[];
  max_revisoes: number;
  janela_revisao_dias: number;
  aceite_tacito_dias: number;
  clausula_pi: string;
  validado_advogado_diabo: boolean;
  alertas_validador: string[];
  hash_sha256: string;
  criado_em: string;
}

export interface Assinatura {
  id: string;
  workspace_id: string;
  deal_id: string;
  escopo_id: string;
  provedor: string;
  status: "pendente" | "assinado" | "recusado";
  nome_assinante: string | null;
  documento_cpf_cnpj: string | null;
  email_assinante: string | null;
  ip_assinante: string | null;
  hash_assinado: string | null;
  assinado_em: string | null;
  criado_em: string;
}

export interface Pagamento {
  id: string;
  workspace_id: string;
  deal_id: string;
  tipo: "sinal" | "saldo" | "aditivo";
  descricao: string;
  valor_brl: number;
  provedor: string;
  cobranca_externa_id: string;
  pix_copia_cola: string;
  status: "aguardando" | "confirmado" | "vencido" | "estornado";
  vencimento_em: string;
  confirmado_em: string | null;
  criado_em: string;
}

export interface ItemChecklistCard {
  id: string;
  titulo: string;
  concluido: boolean;
  categoria: "entregavel" | "qa_aceite";
}

export interface EtapaRoadmap {
  dia: string;
  titulo: string;
  horas: number;
  detalhe: string;
  concluida: boolean;
}

export interface MaterialClienteItem {
  item: string;
  recebido: boolean;
  prazo_dias: number;
}

export interface CardProjeto {
  id: string;
  workspace_id: string;
  deal_id: string;
  perfil_cliente_resumo: string;
  dor_diagnosticada: string;
  checklist_entregaveis: ItemChecklistCard[];
  roadmap_construcao: EtapaRoadmap[];
  notas_arquitetura: string;
  materiais_cliente_status: MaterialClienteItem[];
  url_entrega_previa: string | null;
  pacote_final_conteudo: {
    resumo_entrega: string;
    arquivos: { nome: string; descricao: string; conteudo: string }[];
    instrucoes_acesso: string;
    certificado_cessao_pi: string;
  } | null;
  entregue_em: string | null;
  encerrado_em: string | null;
  criado_em: string;
}

export interface AditivoEscopo {
  id: string;
  workspace_id: string;
  deal_id: string;
  pedido_cliente: string;
  justificativa_fora_escopo: string;
  valor_aditivo_brl: number;
  prazo_extra_dias: number;
  pagamento_id: string | null;
  status: "proposto" | "pago_aprovado" | "recusado";
  criado_em: string;
}

export interface Notificacao {
  id: string;
  workspace_id: string;
  deal_id: string | null;
  tipo: TipoNotificacao;
  categoria_checkin: string | null;
  titulo: string;
  resumo_curto: string;
  recomendacao_socio: string;
  racional_por_que: string;
  resolvida: boolean;
  acao_tomada: string | null;
  criado_em: string;
}

export interface ExecucaoAgente {
  id: string;
  workspace_id: string;
  deal_id: string | null;
  agente: string;
  acao: string;
  resumo: string;
  custo_brl: number;
  visivel_apenas_bastidores: boolean;
  criado_em: string;
}

export const QualificacaoSchema = z.object({
  dor_confirmada: z.string(),
  impacto_mensal_brl: z.number(),
  orcamento_declarado_brl: z.number(),
  urgencia: z.enum(["baixa", "media", "alta", "imediata"]),
  decisor_confirmado: z.boolean(),
  score_qualificacao: z.number().min(0).max(100),
  proxima_acao: z.enum([
    "descartar_silencioso",
    "continuar_conversa",
    "gerar_prototipo",
    "solicitar_checkin_cirurgico",
    "enviar_proposta_escopo",
  ]),
  resposta_ptbr: z.string(),
  motivo_decisao: z.string(),
});
export type ResultadoQualificacao = z.infer<typeof QualificacaoSchema>;
