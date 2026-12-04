import type { CategoriaHabilidade, Habilidade, Oferta, TipoPrototipo, Workspace } from "@/lib/types";

interface CatalogoMicroOferta {
  categoria: CategoriaHabilidade;
  titulo: string;
  nicho: string;
  perfil_comprador: string;
  dor_urgente: string;
  promessa_tangivel: string;
  tipo_prototipo: TipoPrototipo;
  fator_margem: number;
  urgencia_mercado: number;
  facilidade_acesso: number;
  horas_base: number;
}

const CATALOGO_OPORTUNIDADES_BR: CatalogoMicroOferta[] = [
  {
    categoria: "site_landing",
    titulo: "Página de Aula Experimental + Agenda Direta no WhatsApp",
    nicho: "Estúdios de Pilates, Yoga e Boutique Fitness",
    perfil_comprador: "Dona(o) de estúdio com turmas ociosas no meio da tarde/noite",
    dor_urgente:
      "Perde alunos toda semana porque responde Direct atrasado e o Linktree da bio não mostra horários nem converte",
    promessa_tangivel:
      "Página rápida com grade de horários editável e agendamento pré-qualificado direto no WhatsApp em 30 segundos",
    tipo_prototipo: "landing",
    fator_margem: 9.2,
    urgencia_mercado: 9.0,
    facilidade_acesso: 9.4,
    horas_base: 12,
  },
  {
    categoria: "web_mobile_app",
    titulo: "Web App de Pré-Avaliação & Agendamento com Sinal Pix Anti-Falta",
    nicho: "Clínicas Odontológicas e Harmonização / Estética Avançada",
    perfil_comprador: "Sócio(a)-clínico(a) sofrendo com 30%+ de faltas (no-show) em avaliações",
    dor_urgente:
      "Recepção gasta horas no WhatsApp agendando curiosos que faltam e deixam cadeira vazia",
    promessa_tangivel:
      "Fluxo mobile de triagem rápida + reserva de horário confirmada via Pix automático",
    tipo_prototipo: "app",
    fator_margem: 9.6,
    urgencia_mercado: 9.3,
    facilidade_acesso: 8.5,
    horas_base: 20,
  },
  {
    categoria: "slides_apresentacao",
    titulo: "Deck Comercial B2B + Calculadora Interativa de Economia Tributária",
    nicho: "Escritórios Contábeis Consultivos e Consultorias B2B",
    perfil_comprador: "Sócio comercial que perde reuniões para concorrentes por apresentação genérica",
    dor_urgente:
      "Reuniões comerciais longas com PDFs confusos que não provam ROI para empresas do Simples/Lucro Presumido",
    promessa_tangivel:
      "Apresentação executiva enxuta + calculadora ao vivo em R$ para fechar contratos recorrentes na mesma call",
    tipo_prototipo: "slides",
    fator_margem: 8.9,
    urgencia_mercado: 8.4,
    facilidade_acesso: 8.8,
    horas_base: 14,
  },
  {
    categoria: "ferramenta_automacao",
    titulo: "Catálogo B2B de Pedidos Recorrentes com Checkout Pix Instantâneo",
    nicho: "Torrefações, Distribuidoras Artesanais e Atacado Regional",
    perfil_comprador: "Fundador que anota pedidos de restaurantes/empórios manualmente no WhatsApp",
    dor_urgente:
      "Erros de pedido, demora para emitir cobrança e perda de recompra recorrente de clientes B2B",
    promessa_tangivel:
      "Portal próprio de pedidos em 1 minuto com tabela de preços por cliente e geração automática de Pix",
    tipo_prototipo: "ferramenta",
    fator_margem: 9.1,
    urgencia_mercado: 8.7,
    facilidade_acesso: 8.6,
    horas_base: 16,
  },
  {
    categoria: "video_motion",
    titulo: "Kit de 3 Vídeos Verticais de Conversão + Roteiro de Anúncio Click-to-WhatsApp",
    nicho: "Imobiliárias Boutique e Incorporadoras Regionais",
    perfil_comprador: "Diretor comercial com estoque parado e criativos amadores",
    dor_urgente:
      "Custo por lead explodindo no Instagram por falta de vídeos com gancho forte nos primeiros 3 segundos",
    promessa_tangivel:
      "Pacote fechado de 3 peças verticais editadas + estrutura de anúncio direto para corretor no WhatsApp",
    tipo_prototipo: "video",
    fator_margem: 8.4,
    urgencia_mercado: 8.6,
    facilidade_acesso: 8.9,
    horas_base: 11,
  },
  {
    categoria: "treinamento_curso",
    titulo: "Playbook & Treinamento Prático de Atendimento Comercial no WhatsApp",
    nicho: "Redes de Clínicas e Escolas Profissionalizantes",
    perfil_comprador: "Gestor com time de 3 a 10 atendentes perdendo leads pagos",
    dor_urgente:
      "Investe em tráfego pago, mas a equipe demora a responder e não sabe contornar objeção de preço",
    promessa_tangivel:
      "Treinamento enxuto gravado + 15 scripts prontos em PT-BR e painel de acompanhamento de conversão",
    tipo_prototipo: "ferramenta",
    fator_margem: 8.7,
    urgencia_mercado: 8.2,
    facilidade_acesso: 8.1,
    horas_base: 13,
  },
];

/**
 * Agente 1 — Estrategista de Nicho.
 * Cruza habilidades ativas do construtor com oportunidades reais do mercado brasileiro,
 * respeita nichos vetados e distribui alocação via Multi-Armed Bandit (70% exploração campeãs / 30% teste).
 */
export function descobrirOfertasPorHabilidades(params: {
  workspace: Workspace;
  habilidades: Habilidade[];
}): Omit<Oferta, "id">[] {
  const { workspace, habilidades } = params;
  const habsAtivas = habilidades.filter((h) => h.ativa);
  if (habsAtivas.length === 0) return [];

  const vetadosLower = workspace.nichos_vetados.map((v) => v.toLowerCase());

  const candidatas = CATALOGO_OPORTUNIDADES_BR.filter((item) => {
    const bateVeto = vetadosLower.some(
      (v) => v && (item.nicho.toLowerCase().includes(v) || item.titulo.toLowerCase().includes(v))
    );
    if (bateVeto) return false;
    return habsAtivas.some((h) => h.categoria === item.categoria);
  }).map((item) => {
    const hab = habsAtivas.find((h) => h.categoria === item.categoria)!;
    const horasAjustadas = Math.max(
      6,
      Math.round(((item.horas_base + hab.horas_tipicas) / 2) * (6 - hab.nivel * 0.2) * 0.25 * 4) / 4
    );

    const fitConstrutor = (hab.nivel * 0.55 + hab.preferencia * 0.45) * 2; // 0..10
    const scoreBruto =
      (item.fator_margem * 0.32 +
        item.urgencia_mercado * 0.28 +
        item.facilidade_acesso * 0.2 +
        fitConstrutor * 0.2) *
      10;
    const scoreAposta = Math.min(99, Math.round(scoreBruto * 10) / 10);

    const piso = Math.max(
      workspace.piso_projeto_brl,
      Math.ceil((horasAjustadas * workspace.custo_hora_minimo_brl * 1.3) / 100) * 100
    );
    const ticketMin = piso;
    const ticketAlvo = Math.round((piso * 1.45) / 100) * 100;
    const ticketIdeal = Math.round((piso * 1.95) / 100) * 100;

    return {
      workspace_id: workspace.id,
      habilidade_id: hab.id,
      titulo: item.titulo,
      nicho: item.nicho,
      perfil_comprador: item.perfil_comprador,
      dor_urgente: item.dor_urgente,
      promessa_tangivel: item.promessa_tangivel,
      tipo_prototipo: item.tipo_prototipo,
      ticket_min_brl: ticketMin,
      ticket_alvo_brl: ticketAlvo,
      ticket_ideal_brl: ticketIdeal,
      horas_estimadas: horasAjustadas,
      score_aposta: scoreAposta,
      alocacao_bandit_pct: 25,
      orcamento_abordagens: 40,
      abordagens_realizadas: 0,
      respostas_recebidas: 0,
      deals_fechados: 0,
      status: "teste" as "teste" | "ativa",
    };
  });

  candidatas.sort((a, b) => b.score_aposta - a.score_aposta);
  const top = candidatas.slice(0, 4);

  return top.map((c, idx) => ({
    ...c,
    status: idx < 2 ? "ativa" : "teste",
    alocacao_bandit_pct: idx === 0 ? 45 : idx === 1 ? 25 : 15,
  }));
}
