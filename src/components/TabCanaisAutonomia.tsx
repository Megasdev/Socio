"use client";

import { useState } from "react";
import { formatBRL } from "@/lib/format";
import type { obterEstadoCompletoWorkspace } from "@/lib/agents/orchestrator";
import type { CategoriaHabilidade, EtapaFluxo, ModoAutonomia, TipoCanal } from "@/lib/types";

type EstadoWorkspace = ReturnType<typeof obterEstadoCompletoWorkspace>;

const ETAPAS_COLUNAS: { id: EtapaFluxo; label: string }[] = [
  { id: "prospeccao", label: "Prospecção" },
  { id: "qualificacao", label: "Qualificação" },
  { id: "prototipagem", label: "Prototipagem" },
  { id: "proposta_preco", label: "Proposta & Preço" },
  { id: "cobranca_fechamento", label: "Cobrança Pix" },
];

export function TabCanaisAutonomia(props: {
  estado: EstadoWorkspace;
  ocupado: boolean;
  onAtualizarAutonomia: (payload: Record<string, unknown>) => Promise<void>;
  onAtualizarHabilidades: (payload: Record<string, unknown>) => Promise<void>;
  onPanico: () => Promise<void>;
}) {
  const {
    estado,
    ocupado,
    onAtualizarAutonomia,
    onAtualizarHabilidades,
    onPanico,
  } = props;
  const { workspace, canais, politicas, habilidades } = estado;

  const [pisoBrl, setPisoBrl] = useState(workspace.piso_projeto_brl);
  const [sinalPct, setSinalPct] = useState(workspace.percentual_sinal_padrao);
  const [descontoMax, setDescontoMax] = useState(workspace.desconto_avista_max_pct);
  const [horasSemana, setHorasSemana] = useState(workspace.horas_livres_semana);
  const [metaMensal, setMetaMensal] = useState(workspace.meta_mensal_brl);
  const [chavePix, setChavePix] = useState(workspace.chave_pix_recebedor);

  const [novaHabNome, setNovaHabNome] = useState("");
  const [novaHabCat, setNovaHabCat] =
    useState<CategoriaHabilidade>("treinamento_curso");
  const [novaHabHoras, setNovaHabHoras] = useState(12);

  function modoAtual(canal: TipoCanal, etapa: EtapaFluxo): ModoAutonomia {
    return (
      politicas.find((p) => p.canal === canal && p.etapa === etapa)?.modo ??
      "rascunho"
    );
  }

  return (
    <div style={{ display: "grid", gap: "22px" }}>
      {/* Matriz Canal x Etapa */}
      <section className="surface">
        <div className="section-header">
          <div>
            <h1 className="section-title">
              Central de Autonomia Granular & Permissões Anti-Bloqueio
            </h1>
            <p className="section-desc">
              Defina o nível exato de autonomia por canal e por etapa comercial. LinkedIn e
              TikTok mantêm trava estrutural em Modo Rascunho na prospecção fria para evitar
              banimento.
            </p>
          </div>

          <button
            id="btn-panico-global"
            type="button"
            disabled={ocupado}
            onClick={onPanico}
            className="btn btn-danger"
          >
            🛑 Botão de Pânico: Pausar Tudo
          </button>
        </div>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Canal & Saúde Anti-Ban</th>
                {ETAPAS_COLUNAS.map((et) => (
                  <th key={et.id}>{et.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {canais.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <input
                        type="checkbox"
                        checked={c.conectado}
                        onChange={() =>
                          onAtualizarAutonomia({
                            acao: "toggle_conexao_canal",
                            canalId: c.id,
                          })
                        }
                      />
                      <strong>{c.nome_exibicao}</strong>
                    </div>
                    <div style={{ fontSize: "11.5px", color: "var(--ink-secondary)", marginTop: "3px" }}>
                      {c.conta_conectada} · {c.enviados_hoje}/{c.limite_diario} hoje · Bloq.{" "}
                      {c.taxa_bloqueio_pct}%
                    </div>
                  </td>

                  {ETAPAS_COLUNAS.map((et) => {
                    const travadoRascunho =
                      (c.tipo === "linkedin" || c.tipo === "tiktok") &&
                      et.id === "prospeccao";
                    return (
                      <td key={et.id}>
                        <select
                          aria-label={`${c.nome_exibicao} - ${et.label}`}
                          disabled={ocupado || travadoRascunho || !c.conectado}
                          className="select"
                          style={{ padding: "6px 8px", fontSize: "12.5px", minWidth: "148px" }}
                          value={modoAtual(c.tipo, et.id)}
                          onChange={(e) =>
                            onAtualizarAutonomia({
                              acao: "atualizar_celula_matriz",
                              canal: c.tipo,
                              etapa: et.id,
                              modo: e.target.value,
                            })
                          }
                        >
                          <option value="rascunho">Rascunho</option>
                          <option value="aprovacao_1clique">1-Clique</option>
                          <option value="piloto_automatico">Piloto Auto</option>
                        </select>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Guardrails Financeiros & Capacidade */}
      <section className="surface">
        <h2 style={{ fontSize: "18px", marginBottom: "14px" }}>
          Guardrails Financeiros, Capacidade & Chave Pix
        </h2>

        <div className="form-grid">
          <div className="field-group">
            <label className="field-label">Piso Mínimo de Projeto (BRL)</label>
            <input
              type="number"
              className="input mono-num"
              value={pisoBrl}
              onChange={(e) => setPisoBrl(Number(e.target.value))}
            />
          </div>

          <div className="field-group">
            <label className="field-label">Sinal Pix Obrigatório (%)</label>
            <input
              type="number"
              min={30}
              max={100}
              className="input mono-num"
              value={sinalPct}
              onChange={(e) => setSinalPct(Number(e.target.value))}
            />
          </div>

          <div className="field-group">
            <label className="field-label">Desconto Máx. Autorizado (%)</label>
            <input
              type="number"
              min={0}
              max={25}
              className="input mono-num"
              value={descontoMax}
              onChange={(e) => setDescontoMax(Number(e.target.value))}
            />
          </div>

          <div className="field-group">
            <label className="field-label">Capacidade Semanal (Horas)</label>
            <input
              type="number"
              min={4}
              max={60}
              className="input mono-num"
              value={horasSemana}
              onChange={(e) => setHorasSemana(Number(e.target.value))}
            />
          </div>

          <div className="field-group">
            <label className="field-label">Meta Mensal Líquida (BRL)</label>
            <input
              type="number"
              className="input mono-num"
              value={metaMensal}
              onChange={(e) => setMetaMensal(Number(e.target.value))}
            />
          </div>

          <div className="field-group">
            <label className="field-label">Chave Pix Recebedora</label>
            <input
              type="text"
              className="input mono-num"
              value={chavePix}
              onChange={(e) => setChavePix(e.target.value)}
            />
          </div>
        </div>

        <div style={{ marginTop: "16px", display: "flex", justifyContent: "flex-end" }}>
          <button
            type="button"
            disabled={ocupado}
            onClick={() =>
              onAtualizarAutonomia({
                acao: "atualizar_guardrails",
                piso_projeto_brl: pisoBrl,
                percentual_sinal_padrao: sinalPct,
                desconto_avista_max_pct: descontoMax,
                horas_livres_semana: horasSemana,
                meta_mensal_brl: metaMensal,
                chave_pix_recebedor: chavePix,
              })
            }
            className="btn btn-primary"
          >
            Salvar Guardrails (Piso atual: {formatBRL(pisoBrl)})
          </button>
        </div>
      </section>

      {/* Inventário Multidisciplinar de Habilidades */}
      <section className="surface">
        <div className="section-header">
          <div>
            <h2 style={{ fontSize: "18px" }}>
              Inventário de Habilidades & Descoberta Dinâmica de Ofertas
            </h2>
            <p className="section-desc">
              Ligue/desligue o que você quer construir agora; o Estrategista recalibra os
              nichos e preços imediatamente.
            </p>
          </div>
          <button
            type="button"
            disabled={ocupado}
            onClick={() =>
              onAtualizarHabilidades({ acao: "redescobrir_ofertas" })
            }
            className="btn btn-sm"
          >
            Recalcular Micro-Ofertas
          </button>
        </div>

        <div className="clean-list">
          {habilidades.map((hab) => (
            <label
              key={hab.id}
              className="row-item"
              style={{ cursor: "pointer", alignItems: "center" }}
            >
              <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                <input
                  type="checkbox"
                  checked={hab.ativa}
                  onChange={() =>
                    onAtualizarHabilidades({
                      acao: "toggle_habilidade",
                      habilidadeId: hab.id,
                    })
                  }
                />
                <div>
                  <strong>{hab.nome}</strong>
                  <div style={{ fontSize: "12.5px", color: "var(--ink-secondary)" }}>
                    {hab.descricao_entregavel} · Tempo médio: {hab.horas_tipicas}h
                  </div>
                </div>
              </div>
              <span className={`tag ${hab.ativa ? "tag-pine" : "tag-neutral"}`}>
                {hab.ativa ? "Ativa" : "Pausada"}
              </span>
            </label>
          ))}
        </div>

        <hr className="divider" />

        <h3 style={{ fontSize: "15px", marginBottom: "10px" }}>
          Adicionar Nova Habilidade ao Seu Repertório
        </h3>
        <div className="form-grid">
          <input
            className="input"
            placeholder="Ex.: Treinamento Prático de IA para Equipes"
            value={novaHabNome}
            onChange={(e) => setNovaHabNome(e.target.value)}
          />
          <select
            className="select"
            value={novaHabCat}
            onChange={(e) => setNovaHabCat(e.target.value as CategoriaHabilidade)}
          >
            <option value="treinamento_curso">Treinamento & Programas</option>
            <option value="site_landing">Sites & Landing Pages</option>
            <option value="web_mobile_app">Web & Mobile Apps</option>
            <option value="slides_apresentacao">Apresentações / Slides</option>
            <option value="video_motion">Vídeos & Storyboards</option>
            <option value="ferramenta_automacao">Ferramentas Customizadas</option>
          </select>
          <div style={{ display: "flex", gap: "8px" }}>
            <input
              type="number"
              min={4}
              max={60}
              className="input mono-num"
              style={{ maxWidth: "100px" }}
              value={novaHabHoras}
              onChange={(e) => setNovaHabHoras(Number(e.target.value))}
            />
            <button
              type="button"
              disabled={ocupado || !novaHabNome.trim()}
              onClick={async () => {
                await onAtualizarHabilidades({
                  acao: "adicionar_habilidade",
                  nome: novaHabNome.trim(),
                  categoria: novaHabCat,
                  horas_tipicas: novaHabHoras,
                });
                setNovaHabNome("");
              }}
              className="btn btn-primary"
            >
              Incluir & Descobrir Nicho
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
