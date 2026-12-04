import { sha256Hex } from "@/lib/format";
import type { Canal, EtapaFluxo, Lead, ModoAutonomia, TipoCanal, Workspace } from "@/lib/types";

export interface DecisaoSentinela {
  permitido: boolean;
  modoEfetivo: ModoAutonomia;
  motivoBloqueio?: string;
  alertaRisco?: string;
}

const TERMOS_OPTOUT = [
  "sair",
  "pare",
  "parar",
  "nao quero",
  "não quero",
  "descadastrar",
  "remover",
  "me tira",
  "para de mandar",
  "spam",
];

const PROMESSAS_PROIBIDAS = [
  "dobrar suas vendas garantido",
  "100% garantido de retorno",
  "lucro certo",
  "sou 100% humano",
  "não sou robô nem ia",
];

export function detectarPedidoOptOut(mensagemCliente: string): boolean {
  const limpo = mensagemCliente
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  if (limpo === "sair" || limpo === "pare" || limpo === "stop") return true;
  return TERMOS_OPTOUT.some((t) => {
    const tNorm = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return limpo === tNorm || limpo.includes(tNorm);
  });
}

export function hashIdentificadorContato(valor: string): string {
  return sha256Hex(valor.trim().toLowerCase());
}

export function obterHoraSaoPaulo(dataReferencia = new Date()): {
  hora: number;
  diaSemana: number;
} {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "numeric",
    hour12: false,
    weekday: "short",
  }).formatToParts(dataReferencia);

  const horaStr = partes.find((p) => p.type === "hour")?.value ?? "12";
  const weekdayStr = partes.find((p) => p.type === "weekday")?.value ?? "Mon";
  const mapaDia: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  return {
    hora: Number(horaStr) % 24,
    diaSemana: mapaDia[weekdayStr] ?? 1,
  };
}

/**
 * Sentinela Determinística de Compliance, LGPD e Engenharia Anti-Bloqueio.
 * Intercepta toda tentativa de envio externo ANTES de qualquer conector.
 */
export function verificarPoliticaEnvio(params: {
  workspace: Workspace;
  canal: Canal;
  lead: Lead;
  etapa: EtapaFluxo;
  modoConfigurado: ModoAutonomia;
  conteudoMensagem: string;
  suprimido: boolean;
  dataReferencia?: Date;
  ignorarJanelaHorario?: boolean;
}): DecisaoSentinela {
  const { workspace, canal, lead, etapa, modoConfigurado, conteudoMensagem, suprimido } =
    params;

  if (workspace.modo_ferias && etapa === "prospeccao") {
    return {
      permitido: false,
      modoEfetivo: "rascunho",
      motivoBloqueio: "Modo Férias ativo: novas prospecções pausadas.",
    };
  }

  if (suprimido || lead.status_ruido === "suprimido") {
    return {
      permitido: false,
      modoEfetivo: "rascunho",
      motivoBloqueio:
        "LGPD / Lista de Supressão: lead solicitou opt-out ou está bloqueado permanentemente.",
    };
  }

  // Disjuntor automático de reputação (orçamento de reputação)
  if (canal.taxa_bloqueio_pct > 2.0 || canal.saude === "pausado_seguranca") {
    return {
      permitido: false,
      modoEfetivo: "rascunho",
      motivoBloqueio: `Disjuntor Anti-Ban acionado no canal ${canal.nome_exibicao} (taxa de bloqueio ${canal.taxa_bloqueio_pct.toFixed(
        1
      )}% > 2,0%).`,
      alertaRisco: `Canal ${canal.nome_exibicao} pausado preventivamente para proteger reputação da conta.`,
    };
  }

  if (!canal.conectado) {
    return {
      permitido: false,
      modoEfetivo: "rascunho",
      motivoBloqueio: `Canal ${canal.nome_exibicao} desconectado.`,
    };
  }

  if (canal.enviados_hoje >= Math.min(canal.limite_diario, workspace.limite_diario_abordagens) && etapa === "prospeccao") {
    return {
      permitido: false,
      modoEfetivo: "rascunho",
      motivoBloqueio: `Limite diário de segurança atingido em ${canal.nome_exibicao} (${canal.enviados_hoje}/${canal.limite_diario}).`,
    };
  }

  // Janela horária comercial brasileira (Seg–Sáb, ex.: 08h às 20h BRT)
  if (!params.ignorarJanelaHorario && etapa === "prospeccao") {
    const { hora, diaSemana } = obterHoraSaoPaulo(params.dataReferencia);
    if (diaSemana === 0) {
      return {
        permitido: false,
        modoEfetivo: "rascunho",
        motivoBloqueio: "Janela Anti-Spam: prospecção fria bloqueada aos domingos.",
      };
    }
    if (hora < workspace.janela_horario_inicio || hora >= workspace.janela_horario_fim) {
      return {
        permitido: false,
        modoEfetivo: "rascunho",
        motivoBloqueio: `Fora da janela comercial (${workspace.janela_horario_inicio}h–${workspace.janela_horario_fim}h BRT). Envio reagendado.`,
      };
    }
  }

  // Validação de promessas enganosas (CDC / Conar / Ética de IA)
  const textoBaixo = conteudoMensagem.toLowerCase();
  const promessaIlegal = PROMESSAS_PROIBIDAS.find((p) => textoBaixo.includes(p));
  if (promessaIlegal) {
    return {
      permitido: false,
      modoEfetivo: "rascunho",
      motivoBloqueio: `Conteúdo reprovado pela Sentinela (CDC/Ética): "${promessaIlegal}".`,
    };
  }

  // Realismo Técnico das APIs Sociais (Anti-Bloqueio Estrutural):
  // LinkedIn, TikTok e DM fria sem opt-in no Instagram/WhatsApp JAMAIS disparam 100% automatizados.
  const canaisSemApiFria: TipoCanal[] = ["linkedin", "tiktok"];
  if (canaisSemApiFria.includes(canal.tipo)) {
    return {
      permitido: true,
      modoEfetivo: "rascunho",
    };
  }

  if (
    (canal.tipo === "instagram" || canal.tipo === "whatsapp") &&
    !lead.opt_in_confirmado &&
    etapa === "prospeccao"
  ) {
    // Sem janela inbound de 24h aberta: degrada com segurança para Modo Rascunho / Link wa.me
    return {
      permitido: true,
      modoEfetivo: "rascunho",
    };
  }

  return {
    permitido: true,
    modoEfetivo: modoConfigurado,
  };
}
