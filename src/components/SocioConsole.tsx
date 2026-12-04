"use client";

import { useState } from "react";
import type { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";
import { TabHub } from "./TabHub";
import { TabCaixaCirurgica } from "./TabCaixaCirurgica";
import { TabProjetosFechados } from "./TabProjetosFechados";
import { TabCofreFinanceiro } from "./TabCofreFinanceiro";
import { TabCanaisAutonomia } from "./TabCanaisAutonomia";
import { MasterSetupWizard } from "./MasterSetupWizard";
import { ClientViewDrawer } from "./ClientViewDrawer";

type EstadoWorkspace = ReturnType<typeof obterEstadoCompletoWorkspace>;
type AbaPrincipal = "hub" | "caixa" | "projetos" | "cofre" | "canais" | "setup";

export function SocioConsole(props: {
  estadoInicial: EstadoWorkspace;
  abaInicial?: AbaPrincipal;
}) {
  const [drawerAberto, setDrawerAberto] = useState(false);
  const [estado, setEstado] = useState<EstadoWorkspace>(props.estadoInicial);
  const [aba, setAba] = useState<AbaPrincipal>(props.abaInicial ?? "hub");
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  function mostrarAviso(texto: string) {
    setAviso(texto);
    setTimeout(() => {
      setAviso((atual) => (atual === texto ? null : atual));
    }, 5500);
  }

  async function executarOrquestrador(
    acao: "toggle_ativo" | "toggle_ferias" | "rodar_ciclo" | "reset_demo"
  ) {
    setOcupado(true);
    try {
      const resp = await fetch("/api/orchestrator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao }),
      });
      const json = (await resp.json()) as {
        estado?: EstadoWorkspace;
        resumoPassos?: string[];
        mensagem?: string;
      };
      if (json.estado) setEstado(json.estado);
      if (json.resumoPassos?.length) {
        mostrarAviso(json.resumoPassos.join(" · "));
      } else if (json.mensagem) {
        mostrarAviso(json.mensagem);
      }
    } finally {
      setOcupado(false);
    }
  }

  async function resolverCheckin(
    notificacaoId: string,
    acao: "aprovar_proposta" | "enviar_audio_humano" | "deixa_comigo" | "descartar",
    notaPersonalizadaOuAudio?: string,
    descontoAutorizadoPct?: number
  ) {
    setOcupado(true);
    try {
      const resp = await fetch(`/api/checkins/${notificacaoId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao,
          notaPersonalizadaOuAudio,
          descontoAutorizadoPct,
        }),
      });
      const json = (await resp.json()) as {
        estado?: EstadoWorkspace;
        linkProposta?: string;
      };
      if (json.estado) setEstado(json.estado);
      if (acao !== "descartar" && json.linkProposta) {
        mostrarAviso(
          `Proposta + Termo + Pix enviados! Você pode testar a visão do cliente em ${json.linkProposta}`
        );
      } else {
        mostrarAviso("Check-in resolvido.");
      }
    } finally {
      setOcupado(false);
    }
  }

  async function marcarRascunhoEnviado(mensagemId: string) {
    setOcupado(true);
    try {
      const resp = await fetch("/api/orchestrator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "marcar_rascunho_enviado", mensagemId }),
      });
      const json = (await resp.json()) as { estado?: EstadoWorkspace };
      if (json.estado) setEstado(json.estado);
      mostrarAviso("Rascunho registrado como enviado.");
    } finally {
      setOcupado(false);
    }
  }

  async function acaoCardProducao(
    dealId: string,
    payload: {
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
    }
  ) {
    setOcupado(true);
    try {
      const resp = await fetch(`/api/deals/${dealId}/production`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await resp.json()) as {
        estado?: EstadoWorkspace;
        urlEntregaCliente?: string;
      };
      if (json.estado) setEstado(json.estado);
      if (payload.acao === "entregar_cobrar_saldo" && json.urlEntregaCliente) {
        mostrarAviso(
          `Prévia protegida publicada e cobrança Pix do saldo emitida (${json.urlEntregaCliente}).`
        );
      } else if (payload.acao === "criar_aditivo_escopo") {
        mostrarAviso("Aditivo fora do escopo orçado e Pix enviado ao cliente!");
      }
    } finally {
      setOcupado(false);
    }
  }

  async function atualizarAutonomia(payload: Record<string, unknown>) {
    setOcupado(true);
    try {
      const resp = await fetch("/api/autonomy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await resp.json()) as { estado?: EstadoWorkspace };
      if (json.estado) setEstado(json.estado);
      mostrarAviso("Políticas e guardrails atualizados.");
    } finally {
      setOcupado(false);
    }
  }

  async function atualizarHabilidades(payload: Record<string, unknown>) {
    setOcupado(true);
    try {
      const resp = await fetch("/api/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await resp.json()) as { estado?: EstadoWorkspace };
      if (json.estado) setEstado(json.estado);
      mostrarAviso("Inventário sincronizado e micro-ofertas recalculadas pelo Estrategista.");
    } finally {
      setOcupado(false);
    }
  }

  async function recarregarEstado() {
    const r = await fetch("/api/state");
    const j = (await r.json()) as { estado?: EstadoWorkspace } & Partial<EstadoWorkspace>;
    setEstado((j.estado ?? (j as EstadoWorkspace)) as EstadoWorkspace);
  }

  async function acionarPanico() {
    setOcupado(true);
    try {
      const resp = await fetch("/api/orchestrator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "panico_pausar_tudo" }),
      });
      const json = (await resp.json()) as {
        estado?: EstadoWorkspace;
        mensagem?: string;
      };
      if (json.estado) setEstado(json.estado);
      mostrarAviso(json.mensagem || "Todos os agentes e canais foram pausados.");
    } finally {
      setOcupado(false);
    }
  }

  const cardsAtivosCount = estado.dealsFinanciadosVisiveis.filter((d) =>
    ["financiado", "em_producao", "entregue_previa"].includes(d.estado)
  ).length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-group">
          <span className="brand-mark">SC</span>
          <div>
            <div className="brand-title">{estado.workspace.nome_marca}</div>
            <div className="brand-subtitle">
              Sócio Comercial de IA · {estado.workspace.nome_fundador} · Modo Só Ativo
            </div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Navegação Principal">
          <button
            id="nav-hub"
            type="button"
            onClick={() => setAba("hub")}
            className={`nav-tab ${aba === "hub" ? "active" : ""}`}
          >
            Hub
          </button>

          <button
            id="nav-caixa"
            type="button"
            onClick={() => setAba("caixa")}
            className={`nav-tab ${aba === "caixa" ? "active" : ""}`}
          >
            Caixa Cirúrgica
            {estado.checkinsPendentes.length > 0 && (
              <span className="nav-count nav-count-amber">
                {estado.checkinsPendentes.length}
              </span>
            )}
          </button>

          <button
            id="nav-projetos"
            type="button"
            onClick={() => setAba("projetos")}
            className={`nav-tab ${aba === "projetos" ? "active" : ""}`}
          >
            Cards Fechados
            {cardsAtivosCount > 0 && (
              <span className="nav-count nav-count-pine">{cardsAtivosCount}</span>
            )}
          </button>

          <button
            id="nav-cofre"
            type="button"
            onClick={() => setAba("cofre")}
            className={`nav-tab ${aba === "cofre" ? "active" : ""}`}
          >
            Cofre Pix
          </button>

          <button
            id="nav-canais"
            type="button"
            onClick={() => setAba("canais")}
            className={`nav-tab ${aba === "canais" ? "active" : ""}`}
          >
            Canais & Habilidades
          </button>

          <button
            id="nav-setup"
            type="button"
            onClick={() => setAba("setup")}
            className={`nav-tab ${aba === "setup" ? "active" : ""}`}
          >
            Setup Completo
          </button>
          <button
            id="nav-cliente"
            type="button"
            onClick={() => setDrawerAberto(true)}
            className="nav-tab"
          >
            Visão do Cliente
          </button>
        </nav>
      </header>

      {aviso && (
        <div className="toast-banner" role="status">
          <span>{aviso}</span>
          <button
            type="button"
            onClick={() => setAviso(null)}
            style={{
              background: "transparent",
              border: "none",
              color: "#fff",
              cursor: "pointer",
              fontWeight: 700,
            }}
          >
            ✕
          </button>
        </div>
      )}

      <main>
        {aba === "hub" && (
          <TabHub
            estado={estado}
            ocupado={ocupado}
            onAcaoOrquestrador={executarOrquestrador}
            onIrParaAba={setAba}
          />
        )}
        {aba === "caixa" && (
          <TabCaixaCirurgica
            estado={estado}
            ocupado={ocupado}
            onResolverCheckin={resolverCheckin}
            onMarcarRascunhoEnviado={marcarRascunhoEnviado}
          />
        )}
        {aba === "projetos" && (
          <TabProjetosFechados
            estado={estado}
            ocupado={ocupado}
            onAcaoCard={acaoCardProducao}
          />
        )}
        {aba === "cofre" && <TabCofreFinanceiro estado={estado} />}
        {aba === "canais" && (
          <TabCanaisAutonomia
            estado={estado}
            ocupado={ocupado}
            onAtualizarAutonomia={atualizarAutonomia}
            onAtualizarHabilidades={atualizarHabilidades}
            onPanico={acionarPanico}
          />
        )}
        {aba === "setup" && (
          <MasterSetupWizard
            ocupado={ocupado}
            onAtualizado={recarregarEstado}
            onAtivado={() => {
              recarregarEstado();
              mostrarAviso("Setup concluído. Sócio Comercial ativado!");
              setAba("hub");
            }}
            habilidadesAutonomia={
              <TabCanaisAutonomia
                estado={estado}
                ocupado={ocupado}
                onAtualizarAutonomia={atualizarAutonomia}
                onAtualizarHabilidades={atualizarHabilidades}
                onPanico={acionarPanico}
              />
            }
          />
        )}
      </main>
      {drawerAberto && (
        <ClientViewDrawer
          deals={estado.deals.map((d) => ({ id: d.id, titulo: d.titulo, estado: d.estado }))}
          onFechar={() => setDrawerAberto(false)}
        />
      )}
    </div>
  );
}
